import React, { useMemo, useState } from 'react';
import { BookOpen, CalendarPlus, Search, Trash2, Utensils } from 'lucide-react';
import type { MealType, Recipe } from '../types';
import { TiltCard3D } from './TiltCard3D';

interface CookbookViewProps {
  recipes: Recipe[];
  onOpenRecipe: (recipe: Recipe) => void;
  onRemoveFromCookbook: (recipe: Recipe) => Promise<void>;
  onQuickLog: (recipe: Recipe, dateKey: string, mealSlot: MealType, servings: number) => Promise<void>;
  onGoToScanner: () => void;
}

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export const CookbookView: React.FC<CookbookViewProps> = ({
  recipes,
  onOpenRecipe,
  onRemoveFromCookbook,
  onQuickLog,
  onGoToScanner,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [mealFilter, setMealFilter] = useState<'all' | MealType>('all');
  const [loggedId, setLoggedId] = useState<string>('');

  const savedRecipes = useMemo(() => {
    return recipes.filter((r) => r.isSavedToCookbook);
  }, [recipes]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedRecipes.filter((r) => {
      if (mealFilter !== 'all' && r.mealType !== mealFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.ingredientNames.some((ing) => ing.toLowerCase().includes(q))
      );
    });
  }, [savedRecipes, searchQuery, mealFilter]);

  const handleLogToday = async (recipe: Recipe) => {
    await onQuickLog(recipe, getTodayDateKey(), recipe.mealType, 1);
    setLoggedId(recipe.id);
    setTimeout(() => setLoggedId(''), 1400);
  };

  return (
    <div className="space-y-6 krave-animate-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-orange-600">Digital Cookbook</p>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Your Saved Campus Recipes
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {savedRecipes.length} saved recipe{savedRecipes.length === 1 ? '' : 's'} · Search by dish or leftover ingredient
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search recipes or ingredients..."
              className="pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 w-full sm:w-64 focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'breakfast', 'lunch', 'dinner', 'snack'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMealFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  mealFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {savedRecipes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center flex flex-col items-center">
          <img
            src="/src/assets/images/chef_mascot_badge_1797499026795.jpg"
            alt="Empty cookbook illustration"
            referrerPolicy="no-referrer"
            className="w-28 h-28 rounded-2xl object-cover border border-slate-200 mb-4"
          />
          <h2 className="text-xl font-bold text-slate-900">Your digital cookbook is empty</h2>
          <p className="text-sm text-slate-600 max-w-md mt-1.5">
            Snap any meal photo or generate a Pantry Remix, then click &ldquo;Save to Cookbook&rdquo; to keep your go-to recipes handy.
          </p>
          <button
            type="button"
            onClick={onGoToScanner}
            className="krave-tactile-btn mt-5 inline-flex items-center gap-2 px-5 py-2.5 bg-orange-600 text-white text-sm font-semibold rounded-xl hover:bg-orange-700"
          >
            <BookOpen className="w-4 h-4" />
            Scan Your First Meal
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600">
          No saved recipes match &ldquo;{searchQuery}&rdquo;. Try clearing your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((recipe) => (
            <TiltCard3D key={recipe.id} intensity={3}>
              <article className="h-full bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between">
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenRecipe(recipe)}
                    className="block w-full text-left"
                  >
                    <div className="h-44 bg-slate-100 overflow-hidden relative">
                      {recipe.imageThumb ? (
                        <img
                          src={recipe.imageThumb}
                          alt={recipe.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-orange-50 to-slate-100 flex items-center justify-center text-orange-400">
                          <Utensils className="w-9 h-9" />
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="capitalize font-medium text-orange-600">{recipe.mealType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums">{recipe.prepMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums text-emerald-700 font-medium">
                        ${recipe.estimatedCost.toFixed(2)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenRecipe(recipe)}
                      className="text-left block w-full"
                    >
                      <h3 className="text-lg font-bold text-slate-900 hover:text-orange-600 transition-colors line-clamp-1">
                        {recipe.title}
                      </h3>
                    </button>

                    <p className="text-xs text-slate-600 line-clamp-2">{recipe.subtitle}</p>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-mono-nums text-slate-700">
                      <span>{recipe.calories} kcal</span>
                      <span>{recipe.protein}g P</span>
                      <span>{recipe.carbs}g C</span>
                      <span>{recipe.fat}g F</span>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleLogToday(recipe)}
                    className="krave-tactile-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 hover:border-orange-400 whitespace-nowrap"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-orange-600" />
                    {loggedId === recipe.id ? 'Logged Today!' : 'Log Today'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenRecipe(recipe)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900"
                    >
                      Steps ({recipe.steps.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveFromCookbook(recipe)}
                      aria-label={`Remove ${recipe.title} from cookbook`}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            </TiltCard3D>
          ))}
        </div>
      )}
    </div>
  );
};
