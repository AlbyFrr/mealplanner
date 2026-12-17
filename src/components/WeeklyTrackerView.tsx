import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import type { MealLog, MealType, Recipe, UserProfile } from '../types';
import { createClientId } from '../lib/storage';

interface WeeklyTrackerViewProps {
  profile: UserProfile;
  recipes: Recipe[];
  mealLogs: MealLog[];
  onAddMealLog: (log: MealLog) => Promise<void>;
  onDeleteMealLog: (logId: string) => Promise<void>;
}

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MEAL_SLOTS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function formatDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function getMondayOfWeek(offsetWeeks: number): Date {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun, 1 = Mon
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon + offsetWeeks * 7);
  return monday;
}

export const WeeklyTrackerView: React.FC<WeeklyTrackerViewProps> = ({
  profile,
  recipes,
  mealLogs,
  onAddMealLog,
  onDeleteMealLog,
}) => {
  const [weekOffset, setWeekOffset] = useState(0);
  const [modalDayKey, setModalDayKey] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<'recipe' | 'custom'>('recipe');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(recipes[0]?.id || '');
  const [mealSlot, setMealSlot] = useState<MealType>('lunch');
  const [servings, setServings] = useState(1);

  // Custom meal state
  const [customTitle, setCustomTitle] = useState('');
  const [customCalories, setCustomCalories] = useState(450);
  const [customProtein, setCustomProtein] = useState(28);
  const [customCarbs, setCustomCarbs] = useState(48);
  const [customFat, setCustomFat] = useState(14);
  const [customCost, setCustomCost] = useState(4.5);

  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(weekOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return {
        label: DAY_NAMES[i],
        dateKey: formatDateKey(date),
        shortDate: `${date.toLocaleString('en-US', { month: 'short' })} ${date.getDate()}`,
        isToday: formatDateKey(date) === formatDateKey(new Date()),
      };
    });
  }, [weekOffset]);

  const weekLogsMap = useMemo(() => {
    const keys = new Set(weekDays.map((d) => d.dateKey));
    const map: Record<string, MealLog[]> = {};
    for (const d of weekDays) map[d.dateKey] = [];
    for (const log of mealLogs) {
      if (keys.has(log.dateKey)) {
        map[log.dateKey].push(log);
      }
    }
    return map;
  }, [mealLogs, weekDays]);

  const weeklyTotals = useMemo(() => {
    let calories = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;
    let cost = 0;
    let count = 0;
    for (const day of weekDays) {
      for (const item of weekLogsMap[day.dateKey] || []) {
        calories += item.calories;
        protein += item.protein;
        carbs += item.carbs;
        fat += item.fat;
        cost += item.estimatedCost;
        count += 1;
      }
    }
    return {
      calories: Math.round(calories),
      protein: Number(protein.toFixed(1)),
      carbs: Number(carbs.toFixed(1)),
      fat: Number(fat.toFixed(1)),
      cost: Number(cost.toFixed(2)),
      count,
    };
  }, [weekDays, weekLogsMap]);

  const weeklyCalGoal = profile.dailyCalorieGoal * 7;
  const weeklyProtGoal = profile.dailyProteinGoal * 7;
  const weeklyCarbGoal = profile.dailyCarbGoal * 7;
  const weeklyFatGoal = profile.dailyFatGoal * 7;

  const openLogModal = (dateKey: string) => {
    setModalDayKey(dateKey);
    if (recipes.length > 0) {
      setModalMode('recipe');
      setSelectedRecipeId(recipes[0].id);
    } else {
      setModalMode('custom');
    }
    setServings(1);
    setMealSlot('lunch');
  };

  const handleSubmitLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalDayKey) return;

    if (modalMode === 'recipe') {
      const rec = recipes.find((r) => r.id === selectedRecipeId);
      if (!rec) return;
      const mult = Math.max(0.25, servings);
      await onAddMealLog({
        id: createClientId('log'),
        userId: profile.userId,
        dateKey: modalDayKey,
        mealSlot,
        recipeId: rec.id,
        title: rec.title,
        servings: mult,
        calories: Math.round(rec.calories * mult),
        protein: Number((rec.protein * mult).toFixed(1)),
        carbs: Number((rec.carbs * mult).toFixed(1)),
        fat: Number((rec.fat * mult).toFixed(1)),
        estimatedCost: Number((rec.estimatedCost * mult).toFixed(2)),
        createdAt: new Date().toISOString(),
      });
    } else {
      if (!customTitle.trim()) return;
      await onAddMealLog({
        id: createClientId('log'),
        userId: profile.userId,
        dateKey: modalDayKey,
        mealSlot,
        recipeId: '',
        title: customTitle.trim(),
        servings: 1,
        calories: Math.max(0, Math.round(customCalories)),
        protein: Math.max(0, Number(customProtein)),
        carbs: Math.max(0, Number(customCarbs)),
        fat: Math.max(0, Number(customFat)),
        estimatedCost: Math.max(0, Number(customCost)),
        createdAt: new Date().toISOString(),
      });
      setCustomTitle('');
    }
    setModalDayKey(null);
  };

  return (
    <div className="space-y-6 krave-animate-in">
      {/* Header & Week Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-orange-600">Weekly Food Fitness Tracker</p>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Weekly Calendar &amp; Macro Totals
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {weekDays[0].shortDate} – {weekDays[6].shortDate} · {weeklyTotals.count} meal{weeklyTotals.count === 1 ? '' : 's'} logged · ${weeklyTotals.cost.toFixed(2)} est. spend
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="Previous week"
            className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            {weekOffset === 0 ? 'This Week' : weekOffset === -1 ? 'Last Week' : `Week ${weekOffset > 0 ? `+${weekOffset}` : weekOffset}`}
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            aria-label="Next week"
            className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4-Column Weekly Macro Totals Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white border border-slate-200 rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Weekly Calories</span>
            <span className="font-mono-nums">Goal {weeklyCalGoal.toLocaleString()}</span>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono-nums">
            {weeklyTotals.calories.toLocaleString()}{' '}
            <span className="text-xs font-normal text-slate-500">kcal</span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-orange-600 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, (weeklyTotals.calories / Math.max(1, weeklyCalGoal)) * 100)}%` }}
            />
          </div>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Weekly Protein</span>
            <span className="font-mono-nums">Goal {weeklyProtGoal}g</span>
          </div>
          <div className="text-2xl font-bold text-emerald-700 font-mono-nums">
            {weeklyTotals.protein}g
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, (weeklyTotals.protein / Math.max(1, weeklyProtGoal)) * 100)}%` }}
            />
          </div>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Weekly Carbs</span>
            <span className="font-mono-nums">Goal {weeklyCarbGoal}g</span>
          </div>
          <div className="text-2xl font-bold text-amber-700 font-mono-nums">
            {weeklyTotals.carbs}g
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, (weeklyTotals.carbs / Math.max(1, weeklyCarbGoal)) * 100)}%` }}
            />
          </div>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-2xl space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Weekly Fat</span>
            <span className="font-mono-nums">Goal {weeklyFatGoal}g</span>
          </div>
          <div className="text-2xl font-bold text-sky-700 font-mono-nums">
            {weeklyTotals.fat}g
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-600 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, (weeklyTotals.fat / Math.max(1, weeklyFatGoal)) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* 7-Day Calendar Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
        {weekDays.map((day) => {
          const dayLogs = weekLogsMap[day.dateKey] || [];
          const dayCals = dayLogs.reduce((acc, l) => acc + l.calories, 0);
          const dayProt = dayLogs.reduce((acc, l) => acc + l.protein, 0);

          return (
            <div
              key={day.dateKey}
              className={`bg-white border rounded-2xl p-3.5 flex flex-col justify-between min-h-[260px] ${
                day.isToday ? 'border-orange-400 ring-1 ring-orange-200' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      {day.label} {day.isToday ? '· Today' : ''}
                    </div>
                    <div className="text-xs text-slate-500">{day.shortDate}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openLogModal(day.dateKey)}
                    aria-label={`Log food for ${day.shortDate}`}
                    className="p-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 hover:border-orange-400 hover:text-orange-600 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {dayLogs.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No meals logged
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    {MEAL_SLOTS.map((slot) => {
                      const slotItems = dayLogs.filter((l) => l.mealSlot === slot);
                      if (slotItems.length === 0) return null;
                      return (
                        <div key={slot} className="space-y-1">
                          <div className="text-[11px] font-medium text-slate-400 capitalize">
                            {slot}
                          </div>
                          {slotItems.map((item) => (
                            <div
                              key={item.id}
                              className="group p-2 rounded-lg bg-slate-50 border border-slate-200/70 flex items-start justify-between gap-1.5"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-slate-900 truncate">
                                  {item.title}
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono-nums">
                                  {item.calories} kcal · {item.protein}g P
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onDeleteMealLog(item.id)}
                                aria-label={`Delete ${item.title}`}
                                className="opacity-60 group-hover:opacity-100 text-slate-400 hover:text-red-600 p-0.5 shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-2.5 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-mono-nums">
                <span className="text-slate-600">{Math.round(dayCals)} kcal</span>
                <span className="text-emerald-700 font-medium">{dayProt.toFixed(0)}g P</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Log Meal Modal */}
      {modalDayKey ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalDayKey(null)}
        >
          <form
            onSubmit={handleSubmitLog}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xl krave-animate-in"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Log Food to Calendar</h2>
                <p className="text-xs text-slate-500 font-mono-nums">{modalDayKey}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalDayKey(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setModalMode('recipe')}
                disabled={recipes.length === 0}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  modalMode === 'recipe'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 disabled:opacity-40'
                }`}
              >
                From Cookbook / Scans
              </button>
              <button
                type="button"
                onClick={() => setModalMode('custom')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  modalMode === 'custom'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Quick Custom Meal
              </button>
            </div>

            <label className="block text-xs font-medium text-slate-700">
              Meal Slot
              <select
                value={mealSlot}
                onChange={(e) => setMealSlot(e.target.value as MealType)}
                className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snack">Snack</option>
              </select>
            </label>

            {modalMode === 'recipe' ? (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-slate-700">
                  Choose Dish
                  <select
                    value={selectedRecipeId}
                    onChange={(e) => setSelectedRecipeId(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                  >
                    {recipes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} ({r.calories} kcal · {r.protein}g P)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Servings
                  <input
                    type="number"
                    min="0.25"
                    max="6"
                    step="0.25"
                    value={servings}
                    onChange={(e) => setServings(Number(e.target.value) || 1)}
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono-nums"
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-slate-700">
                  Meal Name
                  <input
                    type="text"
                    required
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="e.g. Campus Dining Grilled Salmon"
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-medium text-slate-700">
                    Calories
                    <input
                      type="number"
                      min="0"
                      max="4000"
                      value={customCalories}
                      onChange={(e) => setCustomCalories(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono-nums"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Protein (g)
                    <input
                      type="number"
                      min="0"
                      max="300"
                      value={customProtein}
                      onChange={(e) => setCustomProtein(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono-nums"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Carbs (g)
                    <input
                      type="number"
                      min="0"
                      max="500"
                      value={customCarbs}
                      onChange={(e) => setCustomCarbs(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono-nums"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Fat (g)
                    <input
                      type="number"
                      min="0"
                      max="250"
                      value={customFat}
                      onChange={(e) => setCustomFat(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono-nums"
                    />
                  </label>
                </div>
                <label className="block text-xs font-medium text-slate-700">
                  Est. Cost ($)
                  <input
                    type="number"
                    min="0"
                    max="200"
                    step="0.25"
                    value={customCost}
                    onChange={(e) => setCustomCost(Number(e.target.value))}
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono-nums"
                  />
                </label>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalDayKey(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="krave-tactile-btn px-4 py-2 bg-orange-600 text-white text-xs font-semibold rounded-lg hover:bg-orange-700"
              >
                Save Log
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
