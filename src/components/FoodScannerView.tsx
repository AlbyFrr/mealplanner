import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  CalendarPlus,
  Camera,
  Check,
  Clock,
  DollarSign,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { MealType, Recipe, UserProfile } from '../types';
import {
  compressImageForAnalysis,
  compressImageToThumbnail,
  createClientId,
  fetchAssetAsDataUrl,
  readFileAsDataUrl,
} from '../lib/storage';
import { StepPictographIcon } from './StepPictographIcon';
import { TiltCard3D } from './TiltCard3D';

interface FoodScannerViewProps {
  profile: UserProfile;
  recentUploads: Recipe[];
  onRecipeAnalyzed: (recipe: Recipe) => Promise<void>;
  onToggleCookbook: (recipe: Recipe) => Promise<void>;
  onLogMeal: (recipe: Recipe, dateKey: string, mealSlot: MealType, servings: number) => Promise<void>;
  onOpenRecipe: (recipe: Recipe) => void;
  onGoToDiscover: () => void;
}

const SAMPLE_DISHES = [
  {
    label: 'Sesame Chicken Bowl',
    src: '/src/assets/images/hero_campus_bowl_1797499026210.jpg',
  },
  {
    label: 'Pesto Cherry Pasta',
    src: '/src/assets/images/sample_pasta_pesto_1797499026091.jpg',
  },
  {
    label: 'Berry Yogurt Parfait',
    src: '/src/assets/images/sample_berry_parfait_1797499027261.jpg',
  },
];

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export const FoodScannerView: React.FC<FoodScannerViewProps> = ({
  profile,
  recentUploads,
  onRecipeAnalyzed,
  onToggleCookbook,
  onLogMeal,
  onOpenRecipe,
  onGoToDiscover,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [activeRecipe, setActiveRecipe] = useState<Recipe | null>(recentUploads[0] || null);
  const [modelBadge, setModelBadge] = useState<string>('');
  const [quickLogDate, setQuickLogDate] = useState(getTodayDateKey());
  const [quickLogSlot, setQuickLogSlot] = useState<MealType>('lunch');
  const [quickLogged, setQuickLogged] = useState(false);

  const analyzeImagePayload = async (dataUrl: string, mimeType: string) => {
    setErrorMsg('');
    setPreviewUrl(dataUrl);
    setIsAnalyzing(true);
    setQuickLogged(false);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 65000);

    try {
      const optimized = await compressImageForAnalysis(dataUrl);
      const response = await fetch('/api/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: optimized.dataUrl,
          mimeType: optimized.mimeType || mimeType,
          dietaryTags: profile.dietaryTags,
          allergies: profile.allergies,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not analyze this food photo.');
      }

      const thumb = await compressImageToThumbnail(optimized.dataUrl);
      const now = new Date().toISOString();
      const newRecipe: Recipe = {
        ...data.recipe,
        id: createClientId('rec'),
        userId: profile.userId,
        imageThumb: thumb,
        isSavedToCookbook: false,
        createdAt: now,
        updatedAt: now,
      };

      setActiveRecipe(newRecipe);
      setQuickLogSlot(newRecipe.mealType);
      setModelBadge(data.modelUsed || 'gemini-4-hydrogen');
      await onRecipeAnalyzed(newRecipe);
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setErrorMsg('Analysis took too long and timed out. Please try uploading again.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Something went wrong analyzing the image.');
      }
    } finally {
      clearTimeout(timeoutId);
      setIsAnalyzing(false);
    }
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please upload a JPG, PNG, or WebP food photo.');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      await analyzeImagePayload(dataUrl, file.type);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read image file.');
    }
  };

  const handleSampleDish = async (src: string) => {
    try {
      const { dataUrl, mimeType } = await fetchAssetAsDataUrl(src);
      await analyzeImagePayload(dataUrl, mimeType);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load sample dish.');
    }
  };

  const handleQuickLog = async () => {
    if (!activeRecipe) return;
    await onLogMeal(activeRecipe, quickLogDate, quickLogSlot, 1);
    setQuickLogged(true);
    setTimeout(() => setQuickLogged(false), 2000);
  };

  const uploadsProgress = Math.min(3, profile.uploadCount);
  const remixUnlocked = profile.uploadCount >= 3;

  return (
    <div className="space-y-8 krave-animate-in">
      {/* Top Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Uploader & Samples */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-medium text-orange-600">
              Snap · Cook · Track Macros
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance">
              Turn any food photo into an 8-step recipe.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Upload a plate you are craving. Krave breaks down ingredients, grocery cost, macros, and illustrated steps in seconds.
            </p>
          </div>

          <TiltCard3D intensity={3}>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFileChange(e.dataTransfer.files?.[0]);
              }}
              className={`h-full flex flex-col justify-between p-6 rounded-2xl border transition-colors bg-white ${
                isDragging ? 'border-orange-500 bg-orange-50/40' : 'border-slate-200'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  handleFileChange(file);
                }}
                className="hidden"
              />

              {previewUrl || activeRecipe?.imageThumb ? (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 h-44 mb-4 bg-slate-100">
                  <img
                    src={previewUrl || activeRecipe?.imageThumb}
                    alt="Uploaded dish preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {isAnalyzing ? (
                    <div className="absolute inset-0 bg-slate-900/55 flex flex-col items-center justify-center text-white gap-2">
                      <div className="w-7 h-7 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span className="text-xs font-medium">Identifying ingredients & macros...</span>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-8 px-4 border border-dashed border-slate-300 rounded-xl bg-slate-50 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center mb-3">
                    <Camera className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">Drop a meal photo here</p>
                  <p className="text-xs text-slate-500 mt-1">JPG, PNG, or WebP from your camera roll</p>
                </div>
              )}

              <div className="space-y-4">
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => fileInputRef.current?.click()}
                  className="krave-tactile-btn w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-orange-600 text-white text-sm font-semibold rounded-xl hover:bg-orange-700 disabled:opacity-60"
                >
                  <Upload className="w-4 h-4" />
                  {isAnalyzing ? 'Analyzing Dish...' : 'Upload Food Photo'}
                </button>

                <div>
                  <div className="text-xs text-slate-500 mb-2">Or test instantly with a sample dish:</div>
                  <div className="grid grid-cols-3 gap-2">
                    {SAMPLE_DISHES.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => handleSampleDish(sample.src)}
                        className="group text-left rounded-lg border border-slate-200 overflow-hidden hover:border-orange-400 transition-colors bg-white disabled:opacity-50"
                      >
                        <div className="h-14 overflow-hidden bg-slate-100">
                          <img
                            src={sample.src}
                            alt={sample.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          />
                        </div>
                        <div className="px-2 py-1.5 text-[11px] font-medium text-slate-700 truncate">
                          {sample.label}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </TiltCard3D>

          {/* Pantry Remix Unlock Progress */}
          <div className="p-4 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-900">
                  {remixUnlocked
                    ? 'Pantry Remix Chef Unlocked'
                    : `Pantry Remix Progress (${uploadsProgress}/3 uploads)`}
                </span>
                <span className="font-mono-nums text-slate-500">
                  {profile.uploadCount} uploaded
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-orange-600 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, (uploadsProgress / 3) * 100)}%` }}
                />
              </div>
            </div>
            {remixUnlocked ? (
              <button
                type="button"
                onClick={onGoToDiscover}
                className="krave-tactile-btn inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Open Remix
              </button>
            ) : null}
          </div>
        </div>

        {/* Right: Analysis Results */}
        <div
          ref={resultsRef}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between"
        >
          {errorMsg ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-3 mb-4">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Scan error</div>
                <p className="mt-0.5 text-red-700">{errorMsg}</p>
              </div>
            </div>
          ) : null}

          {isAnalyzing ? (
            <div className="space-y-5 animate-pulse">
              <div className="h-7 w-2/3 bg-slate-200 rounded-lg" />
              <div className="h-4 w-5/6 bg-slate-100 rounded-lg" />
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-16 bg-slate-100 rounded-xl" />
                ))}
              </div>
              <div className="space-y-2.5">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-14 bg-slate-100 rounded-xl" />
                ))}
              </div>
            </div>
          ) : activeRecipe ? (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className="capitalize font-medium text-orange-600">
                      {activeRecipe.mealType}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono-nums">
                      <Clock className="w-3.5 h-3.5" />
                      {activeRecipe.prepMinutes} min
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 font-mono-nums text-emerald-700 font-semibold">
                      <DollarSign className="w-3.5 h-3.5" />
                      {activeRecipe.estimatedCost.toFixed(2)} est.
                    </span>
                    {modelBadge ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-400">
                          {modelBadge.includes('3.5') ? 'Gemini 3.5 Flash Fallback' : 'Gemini 4 Flash'}
                        </span>
                      </>
                    ) : null}
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                    {activeRecipe.title}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">{activeRecipe.subtitle}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleCookbook(activeRecipe)}
                  className={`krave-tactile-btn inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border whitespace-nowrap shrink-0 ${
                    activeRecipe.isSavedToCookbook
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {activeRecipe.isSavedToCookbook ? (
                    <BookmarkCheck className="w-4 h-4" />
                  ) : (
                    <Bookmark className="w-4 h-4" />
                  )}
                  {activeRecipe.isSavedToCookbook ? 'Saved to Cookbook' : 'Save to Cookbook'}
                </button>
              </div>

              {/* Macros Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="text-xs text-slate-500">Calories</div>
                  <div className="text-xl font-bold text-slate-900 font-mono-nums">
                    {activeRecipe.calories}
                    <span className="text-xs font-normal text-slate-500 ml-1">kcal</span>
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="text-xs text-slate-500">Protein</div>
                  <div className="text-xl font-bold text-emerald-700 font-mono-nums">
                    {activeRecipe.protein}g
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="text-xs text-slate-500">Carbs</div>
                  <div className="text-xl font-bold text-amber-700 font-mono-nums">
                    {activeRecipe.carbs}g
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="text-xs text-slate-500">Fat</div>
                  <div className="text-xl font-bold text-sky-700 font-mono-nums">
                    {activeRecipe.fat}g
                  </div>
                </div>
              </div>

              {/* Ingredients & 8-Step Pictograph Guide */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-5">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-slate-900">Ingredients & Cost</h3>
                    <span className="text-xs text-slate-500 font-mono-nums">
                      {activeRecipe.ingredients.length} items
                    </span>
                  </div>
                  <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-64 overflow-y-auto">
                    {activeRecipe.ingredients.map((ing, i) => (
                      <li key={i} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">{ing.name}</div>
                          <div className="text-slate-500">{ing.amount}</div>
                        </div>
                        <span className="font-mono-nums text-slate-600 shrink-0">
                          ${ing.estimatedCost.toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="md:col-span-7">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Quick Steps (Max 8)
                    </h3>
                    <span className="text-xs text-slate-500 font-mono-nums">
                      {activeRecipe.steps.length} steps
                    </span>
                  </div>
                  <ol className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {activeRecipe.steps.slice(0, 8).map((step) => (
                      <li
                        key={step.stepNumber}
                        className="flex items-start gap-2.5 p-2.5 border border-slate-200 rounded-xl bg-slate-50/50"
                      >
                        <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                          <StepPictographIcon type={step.pictograph} className="w-5 h-5 text-slate-700" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-mono-nums font-bold text-orange-600">
                              {step.stepNumber}.
                            </span>
                            <span className="text-xs font-semibold text-slate-900">
                              {step.title}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                            {step.instruction}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              {/* Quick Log Bar */}
              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={quickLogDate}
                    onChange={(e) => setQuickLogDate(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
                  />
                  <select
                    value={quickLogSlot}
                    onChange={(e) => setQuickLogSlot(e.target.value as MealType)}
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
                  >
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                    <option value="snack">Snack</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenRecipe(activeRecipe)}
                    className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    Full View
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickLog}
                    className="krave-tactile-btn inline-flex items-center gap-1.5 px-4 py-2 bg-orange-600 text-white text-xs font-semibold rounded-lg hover:bg-orange-700 whitespace-nowrap"
                  >
                    {quickLogged ? <Check className="w-4 h-4" /> : <CalendarPlus className="w-4 h-4" />}
                    {quickLogged ? 'Logged to Week!' : 'Log This Meal'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4">
              <img
                src="/src/assets/images/chef_mascot_badge_1797499026795.jpg"
                alt="Krave kitchen pot illustration"
                referrerPolicy="no-referrer"
                className="w-28 h-28 rounded-2xl object-cover border border-slate-200 mb-4"
              />
              <h2 className="text-xl font-bold text-slate-900">Ready when you are</h2>
              <p className="text-sm text-slate-600 max-w-md mt-1.5">
                Upload any meal photo on the left—or tap one of the sample dishes—to generate ingredients, grocery cost, macros, and a pictograph recipe in 8 steps or less.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Recent Scans Strip */}
      {recentUploads.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Recent Food Scans</h2>
            <span className="text-xs text-slate-500 font-mono-nums">
              {recentUploads.length} dish{recentUploads.length > 1 ? 'es' : ''}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentUploads.slice(0, 8).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveRecipe(item);
                  setPreviewUrl(item.imageThumb || '');
                }}
                className="krave-3d-lift text-left bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="h-32 bg-slate-100 overflow-hidden w-full">
                  {item.imageThumb ? (
                    <img
                      src={item.imageThumb}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <Camera className="w-6 h-6" />
                    </div>
                  )}
                </div>
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2 w-full">
                  <div className="font-semibold text-sm text-slate-900 truncate">{item.title}</div>
                  <div className="text-xs text-slate-500 font-mono-nums">
                    {item.calories} kcal · {item.protein}g P · ${item.estimatedCost.toFixed(2)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
};
