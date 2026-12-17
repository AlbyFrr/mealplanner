import React, { useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CalendarPlus,
  Check,
  Clock,
  DollarSign,
  Utensils,
  X,
} from 'lucide-react';
import type { MealType, Recipe, SuggestedRecipe } from '../types';
import { StepPictographIcon } from './StepPictographIcon';

interface RecipeDetailModalProps {
  recipe: (Recipe | SuggestedRecipe) & { imageThumb?: string; isSavedToCookbook?: boolean };
  onClose: () => void;
  onSaveToCookbook?: () => void;
  isSaved?: boolean;
  onLogMeal?: (dateKey: string, mealSlot: MealType, servings: number) => void;
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  recipe,
  onClose,
  onSaveToCookbook,
  isSaved = false,
  onLogMeal,
}) => {
  const [showLogForm, setShowLogForm] = useState(false);
  const [dateKey, setDateKey] = useState(getTodayDateKey());
  const [mealSlot, setMealSlot] = useState<MealType>(recipe.mealType || 'lunch');
  const [servings, setServings] = useState(1);
  const [loggedFeedback, setLoggedFeedback] = useState(false);

  const handleConfirmLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onLogMeal) return;
    onLogMeal(dateKey, mealSlot, servings);
    setLoggedFeedback(true);
    setTimeout(() => {
      setLoggedFeedback(false);
      setShowLogForm(false);
    }, 1200);
  };

  const costPerServing = recipe.servings > 0 ? recipe.estimatedCost / recipe.servings : recipe.estimatedCost;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={recipe.title}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden my-8 krave-animate-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
              <span className="capitalize font-medium text-orange-600">{recipe.mealType}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono-nums">
                <Clock className="w-3.5 h-3.5" />
                {recipe.prepMinutes} min
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">{recipe.servings} serving{recipe.servings > 1 ? 's' : ''}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 font-mono-nums text-emerald-700 font-medium">
                <DollarSign className="w-3.5 h-3.5" />
                {recipe.estimatedCost.toFixed(2)} est. (${costPerServing.toFixed(2)}/serving)
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">{recipe.title}</h2>
            <p className="text-sm text-slate-600 mt-1">{recipe.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recipe details"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {recipe.imageThumb ? (
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-56">
              <img
                src={recipe.imageThumb}
                alt={recipe.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          ) : null}

          {/* Macro Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-xs text-slate-500">Calories</div>
              <div className="text-lg font-bold text-slate-900 font-mono-nums mt-0.5">
                {recipe.calories} <span className="text-xs font-normal text-slate-500">kcal</span>
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-xs text-slate-500">Protein</div>
              <div className="text-lg font-bold text-emerald-700 font-mono-nums mt-0.5">
                {recipe.protein}g
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-xs text-slate-500">Carbs</div>
              <div className="text-lg font-bold text-amber-700 font-mono-nums mt-0.5">
                {recipe.carbs}g
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-xs text-slate-500">Fat</div>
              <div className="text-lg font-bold text-sky-700 font-mono-nums mt-0.5">
                {recipe.fat}g
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl col-span-2 sm:col-span-1">
              <div className="text-xs text-slate-500">Fiber</div>
              <div className="text-lg font-bold text-slate-700 font-mono-nums mt-0.5">
                {recipe.fiber}g
              </div>
            </div>
          </div>

          {/* Ingredients & Steps Split */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">Ingredients</h3>
                <span className="text-xs text-slate-500 font-mono-nums">
                  {recipe.ingredients.length} items
                </span>
              </div>
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white">
                {recipe.ingredients.map((ing, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{ing.name}</div>
                      <div className="text-xs text-slate-500">{ing.amount}</div>
                    </div>
                    <span className="text-xs font-mono-nums text-slate-600 shrink-0">
                      ${ing.estimatedCost.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">How to Make It</h3>
                <span className="text-xs text-slate-500 font-mono-nums">
                  {recipe.steps.length} step{recipe.steps.length > 1 ? 's' : ''}
                </span>
              </div>
              <ol className="space-y-2.5">
                {recipe.steps.slice(0, 8).map((step) => (
                  <li
                    key={step.stepNumber}
                    className="flex items-start gap-3 p-3 border border-slate-200 rounded-xl bg-white"
                  >
                    <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-orange-50 border border-orange-100 shrink-0">
                      <StepPictographIcon type={step.pictograph} className="w-5 h-5 text-slate-700" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono-nums font-semibold text-orange-600">
                          0{step.stepNumber}
                        </span>
                        <span className="text-sm font-semibold text-slate-900">{step.title}</span>
                      </div>
                      <p className="text-sm text-slate-600 mt-0.5 leading-snug">{step.instruction}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {showLogForm && onLogMeal ? (
            <form
              onSubmit={handleConfirmLog}
              className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
            >
              <div className="text-sm font-semibold text-slate-900">Log to Weekly Food Calendar</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block text-xs text-slate-600">
                  Date
                  <input
                    type="date"
                    value={dateKey}
                    onChange={(e) => setDateKey(e.target.value)}
                    required
                    className="mt-1 w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900"
                  />
                </label>
                <label className="block text-xs text-slate-600">
                  Meal Slot
                  <select
                    value={mealSlot}
                    onChange={(e) => setMealSlot(e.target.value as MealType)}
                    className="mt-1 w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900"
                  >
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                    <option value="snack">Snack</option>
                  </select>
                </label>
                <label className="block text-xs text-slate-600">
                  Servings
                  <input
                    type="number"
                    min="0.25"
                    max="6"
                    step="0.25"
                    value={servings}
                    onChange={(e) => setServings(Number(e.target.value) || 1)}
                    className="mt-1 w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 font-mono-nums"
                  />
                </label>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowLogForm(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-orange-600 text-white text-xs font-medium rounded-lg hover:bg-orange-700 transition-colors"
                >
                  {loggedFeedback ? <Check className="w-4 h-4" /> : <Utensils className="w-4 h-4" />}
                  {loggedFeedback ? 'Logged!' : 'Confirm Log'}
                </button>
              </div>
            </form>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-50 border-t border-slate-200">
          <div className="text-xs text-slate-500">
            {recipe.dietaryTags && recipe.dietaryTags.length > 0
              ? recipe.dietaryTags.join(' · ')
              : 'Campus-friendly recipe'}
          </div>
          <div className="flex items-center gap-3">
            {onSaveToCookbook ? (
              <button
                type="button"
                onClick={onSaveToCookbook}
                className={`krave-tactile-btn inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border whitespace-nowrap ${
                  isSaved
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                }`}
              >
                {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                {isSaved ? 'Saved in Cookbook' : 'Save to Cookbook'}
              </button>
            ) : null}
            {onLogMeal ? (
              <button
                type="button"
                onClick={() => setShowLogForm((v) => !v)}
                className="krave-tactile-btn inline-flex items-center gap-2 px-4 py-2 bg-orange-600 text-white text-sm font-medium rounded-lg hover:bg-orange-700 whitespace-nowrap"
              >
                <CalendarPlus className="w-4 h-4" />
                Log to Weekly Tracker
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
