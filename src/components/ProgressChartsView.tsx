import React, { useMemo, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import type { MealLog, UserProfile } from '../types';

interface ProgressChartsViewProps {
  profile: UserProfile;
  mealLogs: MealLog[];
  onGoToTracker: () => void;
}

function getLastNDaysKeys(n: number): { dateKey: string; label: string }[] {
  const out: { dateKey: string; label: string }[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const label = `${d.toLocaleString('en-US', { month: 'short' })} ${d.getDate()}`;
    out.push({ dateKey: key, label });
  }
  return out;
}

export const ProgressChartsView: React.FC<ProgressChartsViewProps> = ({
  profile,
  mealLogs,
  onGoToTracker,
}) => {
  const [metric, setMetric] = useState<'calories' | 'protein' | 'cost'>('calories');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const days14 = useMemo(() => getLastNDaysKeys(14), []);

  const dailySeries = useMemo(() => {
    const map = new Map<string, { calories: number; protein: number; carbs: number; fat: number; cost: number; meals: number }>();
    for (const d of days14) {
      map.set(d.dateKey, { calories: 0, protein: 0, carbs: 0, fat: 0, cost: 0, meals: 0 });
    }
    for (const log of mealLogs) {
      const entry = map.get(log.dateKey);
      if (entry) {
        entry.calories += log.calories;
        entry.protein += log.protein;
        entry.carbs += log.carbs;
        entry.fat += log.fat;
        entry.cost += log.estimatedCost;
        entry.meals += 1;
      }
    }
    return days14.map((d) => ({
      ...d,
      ...(map.get(d.dateKey) || { calories: 0, protein: 0, carbs: 0, fat: 0, cost: 0, meals: 0 }),
    }));
  }, [days14, mealLogs]);

  const macroSummary = useMemo(() => {
    let p = 0;
    let c = 0;
    let f = 0;
    let totalCost = 0;
    let totalCals = 0;
    for (const log of mealLogs) {
      p += log.protein;
      c += log.carbs;
      f += log.fat;
      totalCost += log.estimatedCost;
      totalCals += log.calories;
    }
    const pCals = p * 4;
    const cCals = c * 4;
    const fCals = f * 9;
    const sum = pCals + cCals + fCals;
    return {
      protein: Number(p.toFixed(1)),
      carbs: Number(c.toFixed(1)),
      fat: Number(f.toFixed(1)),
      pPct: sum > 0 ? Math.round((pCals / sum) * 100) : 0,
      cPct: sum > 0 ? Math.round((cCals / sum) * 100) : 0,
      fPct: sum > 0 ? Math.round((fCals / sum) * 100) : 0,
      totalCost: Number(totalCost.toFixed(2)),
      totalCals: Math.round(totalCals),
      estimatedTakeoutSavings: Math.max(0, Number((mealLogs.length * 14 - totalCost).toFixed(2))),
    };
  }, [mealLogs]);

  const maxChartValue = useMemo(() => {
    const goal =
      metric === 'calories'
        ? profile.dailyCalorieGoal
        : metric === 'protein'
        ? profile.dailyProteinGoal
        : 20;
    const dataMax = Math.max(
      ...dailySeries.map((d) => (metric === 'calories' ? d.calories : metric === 'protein' ? d.protein : d.cost))
    );
    return Math.max(goal * 1.15, dataMax * 1.15, 10);
  }, [dailySeries, metric, profile.dailyCalorieGoal, profile.dailyProteinGoal]);

  const goalLineValue =
    metric === 'calories'
      ? profile.dailyCalorieGoal
      : metric === 'protein'
      ? profile.dailyProteinGoal
      : Number((profile.weeklyBudgetGoal / 7).toFixed(2));

  const ringRadius = 58;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const pStroke = (macroSummary.pPct / 100) * ringCircumference;
  const cStroke = (macroSummary.cPct / 100) * ringCircumference;
  const fStroke = (macroSummary.fPct / 100) * ringCircumference;

  return (
    <div className="space-y-6 krave-animate-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-orange-600">Nutrition &amp; Budget Analytics</p>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Progress Over Time
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track your 14-day nutrition consistency, macro balance, and home-cooking savings.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          {([
            { id: 'calories', label: 'Calories' },
            { id: 'protein', label: 'Protein (g)' },
            { id: 'cost', label: 'Spend ($)' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMetric(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                metric === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {mealLogs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto">
            <BarChart3 className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">No meal history charted yet</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Log your first meal on the Weekly Log or Food Scanner to watch your macro trends and grocery savings take shape.
          </p>
          <button
            type="button"
            onClick={onGoToTracker}
            className="krave-tactile-btn inline-flex items-center gap-2 px-5 py-2.5 bg-orange-600 text-white text-sm font-semibold rounded-xl hover:bg-orange-700"
          >
            Open Weekly Log
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 14-Day Interactive Bar Chart */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">14-Day Trend</h2>
                <p className="text-xs text-slate-500">
                  Dashed line indicates your daily target ({metric === 'cost' ? `$${goalLineValue}` : `${goalLineValue}${metric === 'protein' ? 'g' : ' kcal'}`})
                </p>
              </div>
              {hoveredIdx !== null && dailySeries[hoveredIdx] ? (
                <div className="text-right text-xs font-mono-nums">
                  <div className="font-semibold text-slate-900">{dailySeries[hoveredIdx].label}</div>
                  <div className="text-slate-600">
                    {dailySeries[hoveredIdx].calories} kcal · {dailySeries[hoveredIdx].protein}g P · $
                    {dailySeries[hoveredIdx].cost.toFixed(2)}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="relative pt-4">
              <svg viewBox="0 0 700 240" className="w-full h-60 overflow-visible" role="img" aria-label="14 day nutrition chart">
                {/* Goal Line */}
                <line
                  x1="0"
                  x2="700"
                  y1={200 - (goalLineValue / maxChartValue) * 180}
                  y2={200 - (goalLineValue / maxChartValue) * 180}
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                  strokeDasharray="5 5"
                />

                {dailySeries.map((day, idx) => {
                  const val =
                    metric === 'calories' ? day.calories : metric === 'protein' ? day.protein : day.cost;
                  const barHeight = Math.max(4, (val / maxChartValue) * 180);
                  const barX = idx * 50 + 10;
                  const barY = 200 - barHeight;
                  const barColor =
                    metric === 'calories'
                      ? '#EA580C'
                      : metric === 'protein'
                      ? '#16A34A'
                      : '#0284C7';

                  return (
                    <g
                      key={day.dateKey}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={barX}
                        y={20}
                        width="30"
                        height="180"
                        rx="6"
                        fill="#F8FAFC"
                      />
                      <rect
                        x={barX}
                        y={barY}
                        width="30"
                        height={barHeight}
                        rx="6"
                        fill={val > 0 ? barColor : '#E2E8F0'}
                        opacity={hoveredIdx === idx ? 1 : 0.88}
                        className="transition-all duration-300"
                      />
                      <text
                        x={barX + 15}
                        y={222}
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px] font-mono-nums"
                      >
                        {idx % 2 === 0 ? day.label.split(' ')[1] : ''}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Macro Split Ring & Savings Card */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Macro Energy Split</h2>
              <div className="flex items-center gap-6">
                <div className="relative w-36 h-36 shrink-0">
                  <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
                    <circle
                      cx="75"
                      cy="75"
                      r={ringRadius}
                      fill="none"
                      stroke="#F1F5F9"
                      strokeWidth="16"
                    />
                    {/* Protein */}
                    <circle
                      cx="75"
                      cy="75"
                      r={ringRadius}
                      fill="none"
                      stroke="#16A34A"
                      strokeWidth="16"
                      strokeDasharray={`${pStroke} ${ringCircumference}`}
                      strokeDashoffset={0}
                    />
                    {/* Carbs */}
                    <circle
                      cx="75"
                      cy="75"
                      r={ringRadius}
                      fill="none"
                      stroke="#D97706"
                      strokeWidth="16"
                      strokeDasharray={`${cStroke} ${ringCircumference}`}
                      strokeDashoffset={-pStroke}
                    />
                    {/* Fat */}
                    <circle
                      cx="75"
                      cy="75"
                      r={ringRadius}
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth="16"
                      strokeDasharray={`${fStroke} ${ringCircumference}`}
                      strokeDashoffset={-(pStroke + cStroke)}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-lg font-bold text-slate-900 font-mono-nums">
                      {mealLogs.length}
                    </span>
                    <span className="text-[11px] text-slate-500">meals</span>
                  </div>
                </div>

                <div className="space-y-2.5 flex-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-emerald-700">Protein</span>
                    <span className="font-mono-nums text-slate-700">
                      {macroSummary.pPct}% ({macroSummary.protein}g)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-amber-700">Carbs</span>
                    <span className="font-mono-nums text-slate-700">
                      {macroSummary.cPct}% ({macroSummary.carbs}g)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sky-700">Fat</span>
                    <span className="font-mono-nums text-slate-700">
                      {macroSummary.fPct}% ({macroSummary.fat}g)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                <TrendingUp className="w-4 h-4" />
                <span>Estimated Campus Savings</span>
              </div>
              <div className="text-3xl font-bold text-slate-900 font-mono-nums">
                ${macroSummary.estimatedTakeoutSavings.toFixed(2)}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Saved vs. ordering $14 average takeout across {mealLogs.length} logged meals (${macroSummary.totalCost.toFixed(2)} home-cooked total).
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
