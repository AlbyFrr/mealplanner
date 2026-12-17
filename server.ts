import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

const PICTOGRAPHS = [
  'chop',
  'heat',
  'pan',
  'boil',
  'mix',
  'season',
  'bake',
  'plate',
  'chill',
  'whisk',
  'drain',
  'drizzle',
] as const;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isAuthOrConfigError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('GEMINI_API_KEY is not configured')
  );
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let primaryCooldownUntil = 0;

function isRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('429') || msg.includes('Rate limit') || msg.includes('RESOURCE_EXHAUSTED');
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function runInteractionWithFallback(params: {
  input: unknown;
  system_instruction: string;
  schema: Record<string, unknown>;
}): Promise<{ text: string; modelUsed: string }> {
  const ai = getAiClient();
  const skipPrimary = Date.now() < primaryCooldownUntil;
  const modelsToTry = skipPrimary ? [FALLBACK_MODEL] : [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown = null;

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    const isPrimary = model === PRIMARY_MODEL;
    const maxAttempts = isPrimary ? 1 : 2;
    const timeoutMs = isPrimary ? 9000 : 45000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const interaction = await withTimeout(
          ai.interactions.create({
            model,
            input: params.input as Parameters<typeof ai.interactions.create>[0]['input'],
            system_instruction: params.system_instruction,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: params.schema,
            },
            ...(isPrimary ? { generation_config: { thinking_level: 'low' } } : {}),
            store: false,
          }),
          timeoutMs,
          model
        );

        const text = interaction.output_text?.trim();
        if (!text) {
          throw new Error(`Empty response returned by ${model}`);
        }
        return { text, modelUsed: model };
      } catch (err) {
        lastError = err;
        if (isAuthOrConfigError(err)) {
          throw err;
        }
        const errMsg = err instanceof Error ? err.message : String(err);
        if (isPrimary) {
          // Put slow or rate-limited primary on 15-minute cooldown so requests route straight to fallback
          if (isRateLimitError(err) || errMsg.includes('timed out')) {
            primaryCooldownUntil = Date.now() + 15 * 60 * 1000;
          }
          console.log(`[Krave Gemini] Primary (${model}) unavailable (${errMsg}); using fallback ${FALLBACK_MODEL}.`);
        } else if (attempt === maxAttempts - 1) {
          console.error(`[Krave Gemini] Fallback (${model}) failed: ${errMsg}`);
        }
        if (attempt < maxAttempts - 1) {
          await sleep(400);
        }
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Gemini request failed on both primary and fallback models.');
}

const RECIPE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short appetizing dish title (max 60 chars).' },
    subtitle: { type: 'string', description: 'Fun, friendly 1-sentence college foodie description (max 140 chars).' },
    mealType: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] },
    prepMinutes: { type: 'integer', description: 'Total prep and cook minutes.' },
    servings: { type: 'integer', description: 'Number of servings.' },
    estimatedCost: { type: 'number', description: 'Estimated total grocery cost in USD for this dish.' },
    calories: { type: 'integer', description: 'Calories per serving.' },
    protein: { type: 'number', description: 'Protein in grams per serving.' },
    carbs: { type: 'number', description: 'Carbohydrates in grams per serving.' },
    fat: { type: 'number', description: 'Fat in grams per serving.' },
    fiber: { type: 'number', description: 'Fiber in grams per serving.' },
    dietaryTags: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 5 short dietary/style tags like High-Protein, Dorm-Friendly, Vegetarian.',
    },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          amount: { type: 'string' },
          estimatedCost: { type: 'number' },
        },
        required: ['name', 'amount', 'estimatedCost'],
      },
      description: 'Necessary ingredients with amounts and estimated cost per ingredient in USD.',
    },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          stepNumber: { type: 'integer' },
          title: { type: 'string', description: '2-4 word step action title.' },
          instruction: { type: 'string', description: 'Short, punchy, easy-to-follow cooking instruction (max 130 chars).' },
          pictograph: {
            type: 'string',
            enum: [...PICTOGRAPHS],
            description: 'Best visual kitchen action pictograph for this step.',
          },
        },
        required: ['stepNumber', 'title', 'instruction', 'pictograph'],
      },
      description: 'Numbered cooking steps, STRICTLY between 3 and 8 steps maximum.',
    },
  },
  required: [
    'title',
    'subtitle',
    'mealType',
    'prepMinutes',
    'servings',
    'estimatedCost',
    'calories',
    'protein',
    'carbs',
    'fat',
    'fiber',
    'dietaryTags',
    'ingredients',
    'steps',
  ],
};

function sanitizeRecipeOutput(raw: Record<string, unknown>) {
  const rawSteps = Array.isArray(raw.steps) ? raw.steps.slice(0, 8) : [];
  const steps = rawSteps.map((s: Record<string, unknown>, idx: number) => {
    const pic = String(s.pictograph || 'mix');
    const validPic = (PICTOGRAPHS as readonly string[]).includes(pic) ? pic : 'mix';
    return {
      stepNumber: idx + 1,
      title: String(s.title || `Step ${idx + 1}`).slice(0, 60),
      instruction: String(s.instruction || '').slice(0, 200),
      pictograph: validPic,
    };
  });

  const rawIngredients = Array.isArray(raw.ingredients) ? raw.ingredients.slice(0, 30) : [];
  const ingredients = rawIngredients.map((ing: Record<string, unknown>) => ({
    name: String(ing.name || 'Ingredient').slice(0, 80),
    amount: String(ing.amount || '1 serving').slice(0, 50),
    estimatedCost: Math.max(0, Number(Number(ing.estimatedCost || 0).toFixed(2))),
  }));

  const ingredientNames = Array.from(
    new Set(ingredients.map((i) => i.name.trim()).filter(Boolean))
  ).slice(0, 30);

  const mealTypeRaw = String(raw.mealType || 'lunch').toLowerCase();
  const mealType = ['breakfast', 'lunch', 'dinner', 'snack'].includes(mealTypeRaw)
    ? mealTypeRaw
    : 'lunch';

  return {
    title: String(raw.title || 'Home-Cooked Dish').slice(0, 120),
    subtitle: String(raw.subtitle || 'Quick, tasty, and budget-smart campus meal.').slice(0, 240),
    mealType,
    prepMinutes: Math.max(1, Math.min(360, Math.round(Number(raw.prepMinutes) || 15))),
    servings: Math.max(1, Math.min(20, Math.round(Number(raw.servings) || 1))),
    estimatedCost: Math.max(0, Number(Number(raw.estimatedCost || 0).toFixed(2))),
    calories: Math.max(0, Math.min(5000, Math.round(Number(raw.calories) || 450))),
    protein: Math.max(0, Number(Number(raw.protein || 20).toFixed(1))),
    carbs: Math.max(0, Number(Number(raw.carbs || 45).toFixed(1))),
    fat: Math.max(0, Number(Number(raw.fat || 15).toFixed(1))),
    fiber: Math.max(0, Number(Number(raw.fiber || 5).toFixed(1))),
    dietaryTags: Array.isArray(raw.dietaryTags)
      ? raw.dietaryTags.map((t) => String(t).slice(0, 40)).slice(0, 8)
      : [],
    ingredients: ingredients.length > 0 ? ingredients : [{ name: 'Mixed Pantry Staples', amount: '1 portion', estimatedCost: 3.5 }],
    ingredientNames: ingredientNames.length > 0 ? ingredientNames : ['Mixed Pantry Staples'],
    steps:
      steps.length > 0
        ? steps
        : [{ stepNumber: 1, title: 'Prep & Plate', instruction: 'Assemble ingredients and serve fresh.', pictograph: 'plate' }],
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, primaryModel: PRIMARY_MODEL, fallbackModel: FALLBACK_MODEL });
  });

  app.post('/api/analyze-food', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, dietaryTags = [], allergies = '' } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Please upload a valid food image.' });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      const validMime =
        typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';

      const prefText =
        Array.isArray(dietaryTags) && dietaryTags.length > 0
          ? `User dietary preferences: ${dietaryTags.join(', ')}.`
          : '';
      const allergyText = allergies ? `Avoid/flag allergies: ${allergies}.` : '';

      const { text, modelUsed } = await runInteractionWithFallback({
        input: [
          {
            type: 'image',
            mime_type: validMime,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: `Analyze this food photo for a college student using Krave. Identify the dish, list exact ingredients with realistic grocery cost estimates (USD), provide accurate per-serving nutrition macros (calories, protein, carbs, fat, fiber), and write clear, fun, numbered cooking steps (AT MOST 8 STEPS total, each short and paired with a pictograph). ${prefText} ${allergyText}`,
          },
        ],
        system_instruction:
          'You are Krave, a friendly, upbeat culinary coach for college students. Keep instructions short, clear, encouraging, and budget-aware. Never exceed 8 steps in the steps array. Always return valid JSON matching the schema.',
        schema: RECIPE_SCHEMA,
      });

      const parsed = JSON.parse(text) as Record<string, unknown>;
      const recipe = {
        ...sanitizeRecipeOutput(parsed),
        source: 'upload' as const,
      };

      res.json({ recipe, modelUsed });
    } catch (err) {
      console.error('[Krave /api/analyze-food error]', err);
      const message = err instanceof Error ? err.message : 'Failed to analyze food photo.';
      const status = isAuthOrConfigError(err) ? 401 : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/pantry-remix', async (req: Request, res: Response) => {
    try {
      const {
        previousIngredients = [],
        previousDishTitles = [],
        dietaryTags = [],
        allergies = '',
      } = req.body ?? {};

      if (!Array.isArray(previousIngredients) || previousIngredients.length === 0) {
        res.status(400).json({ error: 'Upload at least 3 food photos first to unlock Pantry Remix.' });
        return;
      }

      const uniqueIngredients = Array.from(new Set(previousIngredients.map(String))).slice(0, 45);
      const recentTitles = Array.isArray(previousDishTitles)
        ? previousDishTitles.map(String).slice(0, 12)
        : [];

      const remixSchema = {
        type: 'object',
        properties: {
          suggestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                ...RECIPE_SCHEMA.properties,
                reusedIngredients: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Exact ingredients reused from the user pantry list.',
                },
                extraIngredientsNeeded: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Minimal extra ingredients needed (0-3 items).',
                },
              },
              required: [
                ...RECIPE_SCHEMA.required,
                'reusedIngredients',
                'extraIngredientsNeeded',
              ],
            },
          },
        },
        required: ['suggestions'],
      };

      const { text, modelUsed } = await runInteractionWithFallback({
        input: `Create 3 creative, tasty, budget-friendly custom recipes for a college student using ingredients they ALREADY used in previous uploaded dishes!
Available ingredients from previous uploads: ${uniqueIngredients.join(', ')}.
Previous dishes already cooked/scanned (do NOT repeat these exact dishes): ${recentTitles.join(', ')}.
Dietary preferences: ${Array.isArray(dietaryTags) && dietaryTags.length ? dietaryTags.join(', ') : 'Balanced & student-friendly'}.
Allergies/dislikes: ${allergies || 'None'}.
Each recipe MUST maximize reused ingredients, keep extra purchases minimal, stay budget-smart, include full macros/costs, and have AT MOST 8 numbered steps with pictographs.`,
        system_instruction:
          'You are Krave Pantry Remix Chef, helping college students remix leftover ingredients into exciting new meals without wasting food or money. Keep every recipe to at most 8 short, fun steps.',
        schema: remixSchema,
      });

      const parsed = JSON.parse(text) as { suggestions?: Record<string, unknown>[] };
      const suggestions = (parsed.suggestions || []).slice(0, 3).map((item) => ({
        ...sanitizeRecipeOutput(item),
        source: 'pantry_remix' as const,
        reusedIngredients: Array.isArray(item.reusedIngredients)
          ? item.reusedIngredients.map(String).slice(0, 12)
          : [],
        extraIngredientsNeeded: Array.isArray(item.extraIngredientsNeeded)
          ? item.extraIngredientsNeeded.map(String).slice(0, 6)
          : [],
      }));

      res.json({ suggestions, modelUsed });
    } catch (err) {
      console.error('[Krave /api/pantry-remix error]', err);
      const message = err instanceof Error ? err.message : 'Failed to generate pantry remix ideas.';
      res.status(isAuthOrConfigError(err) ? 401 : 500).json({ error: message });
    }
  });

  app.post('/api/discover-dishes', async (req: Request, res: Response) => {
    try {
      const {
        dietaryTags = [],
        allergies = '',
        recentDishes = [],
        mealFocus = 'any',
      } = req.body ?? {};

      const discoverSchema = {
        type: 'object',
        properties: {
          recommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                ...RECIPE_SCHEMA.properties,
                whyYouWillLoveIt: {
                  type: 'string',
                  description: 'Short fun 1-sentence reason why this matches their vibe & preferences.',
                },
              },
              required: [...RECIPE_SCHEMA.required, 'whyYouWillLoveIt'],
            },
          },
        },
        required: ['recommendations'],
      };

      const { text, modelUsed } = await runInteractionWithFallback({
        input: `Recommend 3 brand-new dishes for a college student to try based on their dietary preferences!
Dietary preferences: ${Array.isArray(dietaryTags) && dietaryTags.length ? dietaryTags.join(', ') : 'Balanced, affordable, high-flavor'}.
Meal focus: ${mealFocus}.
Allergies/dislikes to strictly avoid: ${allergies || 'None'}.
Dishes they already have (avoid repeating): ${Array.isArray(recentDishes) ? recentDishes.join(', ') : 'None'}.
Keep each recipe affordable, dorm/apartment friendly, macro-balanced, and STRICTLY at most 8 short numbered steps with pictographs.`,
        system_instruction:
          'You are Krave Culinary Scout, recommending crave-worthy new dishes tailored to a college student lifestyle and dietary preferences. Max 8 steps per recipe.',
        schema: discoverSchema,
      });

      const parsed = JSON.parse(text) as { recommendations?: Record<string, unknown>[] };
      const recommendations = (parsed.recommendations || []).slice(0, 3).map((item) => ({
        ...sanitizeRecipeOutput(item),
        source: 'discovery' as const,
        whyYouWillLoveIt: String(item.whyYouWillLoveIt || 'Tailored to your dietary vibe.').slice(0, 180),
      }));

      res.json({ recommendations, modelUsed });
    } catch (err) {
      console.error('[Krave /api/discover-dishes error]', err);
      const message = err instanceof Error ? err.message : 'Failed to discover new dishes.';
      res.status(isAuthOrConfigError(err) ? 401 : 500).json({ error: message });
      return;
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Krave server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Krave server:', err);
  process.exit(1);
});
