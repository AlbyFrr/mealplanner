export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type RecipeSource = 'upload' | 'pantry_remix' | 'discovery';

export type StepPictograph =
  | 'chop'
  | 'heat'
  | 'pan'
  | 'boil'
  | 'mix'
  | 'season'
  | 'bake'
  | 'plate'
  | 'chill'
  | 'whisk'
  | 'drain'
  | 'drizzle';

export interface IngredientItem {
  name: string;
  amount: string;
  estimatedCost: number;
}

export interface CookingStep {
  stepNumber: number;
  title: string;
  instruction: string;
  pictograph: StepPictograph;
}

export interface Recipe {
  id: string;
  userId: string;
  title: string;
  subtitle: string;
  mealType: MealType;
  source: RecipeSource;
  prepMinutes: number;
  servings: number;
  estimatedCost: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  ingredients: IngredientItem[];
  ingredientNames: string[];
  steps: CookingStep[];
  dietaryTags: string[];
  imageThumb: string;
  isSavedToCookbook: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SuggestedRecipe extends Omit<Recipe, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'isSavedToCookbook' | 'imageThumb'> {
  reusedIngredients?: string[];
  extraIngredientsNeeded?: string[];
  whyYouWillLoveIt?: string;
}

export interface MealLog {
  id: string;
  userId: string;
  dateKey: string; // YYYY-MM-DD
  mealSlot: MealType;
  recipeId: string;
  title: string;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  estimatedCost: number;
  createdAt: string;
}

export interface UserProfile {
  userId: string;
  displayName: string;
  dietaryTags: string[];
  allergies: string;
  dailyCalorieGoal: number;
  dailyProteinGoal: number;
  dailyCarbGoal: number;
  dailyFatGoal: number;
  weeklyBudgetGoal: number;
  uploadCount: number;
  createdAt: string;
  updatedAt: string;
}

export const DIETARY_OPTIONS = [
  'High-Protein',
  'Budget Under $5',
  '15-Min Dorm Friendly',
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
  'Low-Carb',
  'Halal',
  'Spicy Lover',
  'Meal-Prep Friendly',
  'Mediterranean',
] as const;

export const PICTOGRAPH_OPTIONS: StepPictograph[] = [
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
];
