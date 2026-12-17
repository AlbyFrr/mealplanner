import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  ChefHat,
  Compass,
  Lock,
  Sparkles,
  Upload,
} from 'lucide-react';
import { DIETARY_OPTIONS, type Recipe, type SuggestedRecipe, type UserProfile } from '../types';
import { createClientId } from '../lib/storage';
import { TiltCard3D } from './TiltCard3D';

interface DiscoverViewProps {
  profile: UserProfile;
  recipes: Recipe[];
  onSavePreferences: (nextProfile: UserProfile) => Promise<void>;
  onSaveSuggestedToCookbook: (recipe: Recipe) => Promise<void>;
  onOpenSuggested: (recipe: SuggestedRecipe) => void;
  onGoToScanner: () => void;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  profile,
  recipes,
  onSavePreferences,
  onSaveSuggestedToCookbook,
  onOpenSuggested,
  onGoToScanner,
}) => {
  const [dietaryTags, setDietaryTags] = useState<string[]>(profile.dietaryTags);
  const [allergies, setAllergies] = useState(profile.allergies);
  const [dailyCalories, setDailyCalories] = useState(profile.dailyCalorieGoal);
  const [dailyProtein, setDailyProtein] = useState(profile.dailyProteinGoal);
  const [prefsSaved, setPrefsSaved] = useState(false);

  const [pantrySuggestions, setPantrySuggestions] = useState<SuggestedRecipe[]>([]);
  const [loadingPantry, setLoadingPantry] = useState(false);
  const [pantryError, setPantryError] = useState('');

  const [discoveries, setDiscoveries] = useState<SuggestedRecipe[]>([]);
  const [loadingDiscover, setLoadingDiscover] = useState(false);
  const [discoverError, setDiscoverError] = useState('');
  const [mealFocus, setMealFocus] = useState<'any' | 'breakfast' | 'lunch' | 'dinner'>('any');
  const [savedTitles, setSavedTitles] = useState<Set<string>>(new Set());

  const uploadedRecipes = useMemo(
    () => recipes.filter((r) => r.source === 'upload'),
    [recipes]
  );

  const collectedIngredients = useMemo(() => {
    const counts = new Map<string, number>();
    for (const rec of uploadedRecipes) {
      for (const ing of rec.ingredientNames) {
        const clean = ing.trim();
        if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [uploadedRecipes]);

  const remixUnlocked = profile.uploadCount >= 3 || uploadedRecipes.length >= 3;

  const toggleTag = (tag: string) => {
    setDietaryTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 12)
    );
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSavePreferences({
      ...profile,
      dietaryTags,
      allergies,
      dailyCalorieGoal: dailyCalories,
      dailyProteinGoal: dailyProtein,
    });
    setPrefsSaved(true);
    setTimeout(() => setPrefsSaved(false), 1800);
  };

  const handleGeneratePantryRemix = async () => {
    setLoadingPantry(true);
    setPantryError('');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 65000);
    try {
      const response = await fetch('/api/pantry-remix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          previousIngredients: collectedIngredients,
          previousDishTitles: uploadedRecipes.map((r) => r.title),
          dietaryTags,
          allergies,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not generate pantry remix recipes.');
      setPantrySuggestions(data.suggestions || []);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setPantryError('Request timed out. Please try again.');
      } else {
        setPantryError(err instanceof Error ? err.message : 'Failed to generate remix ideas.');
      }
    } finally {
      clearTimeout(timeoutId);
      setLoadingPantry(false);
    }
  };

  const handleGenerateDiscoveries = async () => {
    setLoadingDiscover(true);
    setDiscoverError('');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 65000);
    try {
      const response = await fetch('/api/discover-dishes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          dietaryTags,
          allergies,
          recentDishes: recipes.map((r) => r.title),
          mealFocus,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not fetch new dish recommendations.');
      setDiscoveries(data.recommendations || []);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setDiscoverError('Request timed out. Please try again.');
      } else {
        setDiscoverError(err instanceof Error ? err.message : 'Failed to recommend new dishes.');
      }
    } finally {
      clearTimeout(timeoutId);
      setLoadingDiscover(false);
    }
  };

  const handleSaveSuggestion = async (item: SuggestedRecipe) => {
    const now = new Date().toISOString();
    const rec: Recipe = {
      ...item,
      id: createClientId('rec'),
      userId: profile.userId,
      imageThumb: '',
      isSavedToCookbook: true,
      createdAt: now,
      updatedAt: now,
    };
    await onSaveSuggestedToCookbook(rec);
    setSavedTitles((prev) => new Set(prev).add(item.title));
  };

  return (
    <div className="space-y-8 krave-animate-in">
      {/* Section 1: Pantry Remix (Unlocked at 3+ Uploads) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-orange-600">
              <ChefHat className="w-4 h-4" />
              <span>Pantry Remix Chef</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums text-slate-500">
                {Math.max(profile.uploadCount, uploadedRecipes.length)} / 3 food uploads
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Custom Recipes From Your Previous Ingredients
            </h1>
            <p className="text-sm text-slate-600">
              Once you upload 3 or more food photos, Krave combines ingredients you already used into brand-new dorm-friendly dishes.
            </p>
          </div>

          {remixUnlocked ? (
            <button
              type="button"
              disabled={loadingPantry}
              onClick={handleGeneratePantryRemix}
              className="krave-tactile-btn inline-flex items-center gap-2 px-5 py-2.5 bg-orange-600 text-white text-sm font-semibold rounded-xl hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              {loadingPantry ? 'Remixing Pantry...' : 'Generate Pantry Remix'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToScanner}
              className="krave-tactile-btn inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              Upload {3 - Math.max(profile.uploadCount, uploadedRecipes.length)} More Food
              {3 - Math.max(profile.uploadCount, uploadedRecipes.length) === 1 ? '' : 's'}
            </button>
          )}
        </div>

        {!remixUnlocked ? (
          <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-500 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-900">
                Upload {3 - Math.max(profile.uploadCount, uploadedRecipes.length)} more food photo
                {3 - Math.max(profile.uploadCount, uploadedRecipes.length) === 1 ? '' : 's'} to unlock custom pantry remixes
              </div>
              <p className="text-xs text-slate-600">
                {collectedIngredients.length > 0
                  ? `Ingredients collected so far: ${collectedIngredients.slice(0, 12).join(', ')}.`
                  : 'Scan your meals on the Scan Food tab (or try the 3 sample dishes) to collect ingredients automatically.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-900">Ingredients from your previous dishes: </span>
              {collectedIngredients.slice(0, 18).join(' · ')}
            </div>

            {pantryError ? (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{pantryError}</span>
              </div>
            ) : null}

            {pantrySuggestions.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {pantrySuggestions.map((item, idx) => (
                  <TiltCard3D key={idx} intensity={3}>
                    <div className="h-full p-5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="capitalize font-medium text-orange-600">{item.mealType}</span>
                          <span className="font-mono-nums text-emerald-700 font-semibold">
                            ${item.estimatedCost.toFixed(2)}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                        <p className="text-xs text-slate-600">{item.subtitle}</p>
                        {item.reusedIngredients && item.reusedIngredients.length > 0 ? (
                          <div className="text-xs text-emerald-800 pt-1">
                            <span className="font-semibold">Reuses: </span>
                            {item.reusedIngredients.join(', ')}
                          </div>
                        ) : null}
                        {item.extraIngredientsNeeded && item.extraIngredientsNeeded.length > 0 ? (
                          <div className="text-xs text-slate-500">
                            <span className="font-medium">Add: </span>
                            {item.extraIngredientsNeeded.join(', ')}
                          </div>
                        ) : null}
                      </div>

                      <div className="space-y-3 pt-2 border-t border-slate-200">
                        <div className="flex items-center justify-between text-xs font-mono-nums text-slate-700">
                          <span>{item.calories} kcal</span>
                          <span>{item.protein}g P</span>
                          <span>{item.steps.length} steps</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenSuggested(item)}
                            className="flex-1 py-2 px-3 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 hover:border-orange-400"
                          >
                            View Steps
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveSuggestion(item)}
                            className="krave-tactile-btn py-2 px-3 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 inline-flex items-center gap-1"
                          >
                            {savedTitles.has(item.title) ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Bookmark className="w-3.5 h-3.5" />
                            )}
                            {savedTitles.has(item.title) ? 'Saved' : 'Save'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </TiltCard3D>
                ))}
              </div>
            ) : (
              <div className="p-6 border border-dashed border-slate-200 rounded-xl text-center text-sm text-slate-500">
                Click &ldquo;Generate Pantry Remix&rdquo; above to invent 3 custom recipes using your saved ingredients.
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Dietary Preferences & New Dish Recommendations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Preferences Panel */}
        <form
          onSubmit={handleSavePrefs}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
        >
          <div>
            <p className="text-xs font-medium text-orange-600">Personalization</p>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Dietary Preferences &amp; Goals
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Shape your daily macro targets and dish recommendations.
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700">Select Dietary Styles</div>
            <div className="flex flex-wrap gap-2">
              {DIETARY_OPTIONS.map((tag) => {
                const active = dietaryTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      active
                        ? 'bg-orange-600 border-orange-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block text-xs font-medium text-slate-700">
            Allergies or Dislikes
            <input
              type="text"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              placeholder="e.g. peanuts, shellfish, cilantro"
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-700">
              Daily Calories Goal
              <input
                type="number"
                min="800"
                max="6000"
                step="50"
                value={dailyCalories}
                onChange={(e) => setDailyCalories(Number(e.target.value))}
                className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono-nums"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Daily Protein Goal (g)
              <input
                type="number"
                min="20"
                max="400"
                step="5"
                value={dailyProtein}
                onChange={(e) => setDailyProtein(Number(e.target.value))}
                className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono-nums"
              />
            </label>
          </div>

          <button
            type="submit"
            className="krave-tactile-btn w-full py-2.5 px-4 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-slate-800 inline-flex items-center justify-center gap-2"
          >
            {prefsSaved ? <Check className="w-4 h-4" /> : null}
            {prefsSaved ? 'Preferences Saved!' : 'Save Preferences'}
          </button>
        </form>

        {/* New Dishes To Try */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-orange-600">
                <Compass className="w-4 h-4" />
                <span>Recommended For You</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                New Dishes to Try
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={mealFocus}
                onChange={(e) => setMealFocus(e.target.value as typeof mealFocus)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white text-slate-700"
              >
                <option value="any">Any Meal</option>
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
              </select>
              <button
                type="button"
                disabled={loadingDiscover}
                onClick={handleGenerateDiscoveries}
                className="krave-tactile-btn inline-flex items-center gap-1.5 px-4 py-2 bg-orange-600 text-white text-xs font-semibold rounded-lg hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {loadingDiscover ? 'Finding Dishes...' : 'Recommend Dishes'}
              </button>
            </div>
          </div>

          {discoverError ? (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{discoverError}</span>
            </div>
          ) : null}

          {discoveries.length > 0 ? (
            <div className="space-y-3">
              {discoveries.map((dish, idx) => (
                <div
                  key={idx}
                  className="krave-3d-lift p-4 border border-slate-200 rounded-xl bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="capitalize font-medium text-orange-600">{dish.mealType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums">{dish.prepMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums text-emerald-700 font-semibold">
                        ${dish.estimatedCost.toFixed(2)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums">{dish.calories} kcal / {dish.protein}g P</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{dish.title}</h3>
                    <p className="text-xs text-slate-600">{dish.whyYouWillLoveIt || dish.subtitle}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenSuggested(dish)}
                      className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 hover:border-orange-400 whitespace-nowrap"
                    >
                      Recipe ({dish.steps.length} steps)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveSuggestion(dish)}
                      className="krave-tactile-btn px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      {savedTitles.has(dish.title) ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" />
                      )}
                      {savedTitles.has(dish.title) ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 rounded-xl">
              <p className="text-sm font-medium text-slate-700">
                Ready for fresh meal inspo?
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Tap &ldquo;Recommend Dishes&rdquo; to discover 3 new recipes matched to your dietary preferences and college budget.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
