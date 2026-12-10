import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { resolveRecipeNutrition, type Recipe } from '../types/recipe';

interface NutritionChartsProps {
  recipe: Pick<Recipe, 'calories' | 'servings' | 'subCategory' | 'nutrition'>;
  targetServings: number;
}

// Reference daily values based on 2150 kcal Indonesian AKG standard
const AKG_REFERENCE = {
  proteinGrams: 60,
  carbsGrams: 300,
  fatGrams: 67,
  fiberGrams: 30,
  sodiumMg: 1500,
} as const;

const MACRO_COLORS = ['#15803D', '#D97706', '#475569'] as const;

export const NutritionCharts: React.FC<NutritionChartsProps> = ({ recipe, targetServings }) => {
  const [viewMode, setViewMode] = useState<'per_serving' | 'total_batch'>('per_serving');

  const baseNutrition = useMemo(() => resolveRecipeNutrition(recipe), [recipe]);
  const scaleFactor = viewMode === 'total_batch' ? targetServings : 1;

  const displayed = useMemo(() => {
    return {
      calories: Math.round(recipe.calories * scaleFactor),
      protein: Math.round(baseNutrition.proteinGrams * scaleFactor * 10) / 10,
      carbs: Math.round(baseNutrition.carbsGrams * scaleFactor * 10) / 10,
      fat: Math.round(baseNutrition.fatGrams * scaleFactor * 10) / 10,
      fiber: Math.round(baseNutrition.fiberGrams * scaleFactor * 10) / 10,
      sugar: Math.round(baseNutrition.sugarGrams * scaleFactor * 10) / 10,
      sodium: Math.round(baseNutrition.sodiumMg * scaleFactor),
    };
  }, [baseNutrition, recipe.calories, scaleFactor]);

  const macroCalorieData = useMemo(() => {
    const proteinKcal = Math.round(displayed.protein * 4);
    const carbsKcal = Math.round(displayed.carbs * 4);
    const fatKcal = Math.round(displayed.fat * 9);
    const totalMacroKcal = Math.max(1, proteinKcal + carbsKcal + fatKcal);

    return [
      {
        name: 'Protein',
        grams: displayed.protein,
        kcal: proteinKcal,
        pct: Math.round((proteinKcal / totalMacroKcal) * 100),
        color: MACRO_COLORS[0],
      },
      {
        name: 'Karbohidrat',
        grams: displayed.carbs,
        kcal: carbsKcal,
        pct: Math.round((carbsKcal / totalMacroKcal) * 100),
        color: MACRO_COLORS[1],
      },
      {
        name: 'Lemak',
        grams: displayed.fat,
        kcal: fatKcal,
        pct: Math.round((fatKcal / totalMacroKcal) * 100),
        color: MACRO_COLORS[2],
      },
    ];
  }, [displayed.carbs, displayed.fat, displayed.protein]);

  const akgComparisonData = useMemo(() => {
    // Always evaluate AKG % against a single serving or scaled selection transparently
    return [
      {
        nutrient: 'Protein',
        akgPct: Math.min(150, Math.round((displayed.protein / AKG_REFERENCE.proteinGrams) * 100)),
        amountLabel: `${displayed.protein}g / ${AKG_REFERENCE.proteinGrams}g`,
      },
      {
        nutrient: 'Karbo',
        akgPct: Math.min(150, Math.round((displayed.carbs / AKG_REFERENCE.carbsGrams) * 100)),
        amountLabel: `${displayed.carbs}g / ${AKG_REFERENCE.carbsGrams}g`,
      },
      {
        nutrient: 'Lemak',
        akgPct: Math.min(150, Math.round((displayed.fat / AKG_REFERENCE.fatGrams) * 100)),
        amountLabel: `${displayed.fat}g / ${AKG_REFERENCE.fatGrams}g`,
      },
      {
        nutrient: 'Serat',
        akgPct: Math.min(150, Math.round((displayed.fiber / AKG_REFERENCE.fiberGrams) * 100)),
        amountLabel: `${displayed.fiber}g / ${AKG_REFERENCE.fiberGrams}g`,
      },
      {
        nutrient: 'Natrium',
        akgPct: Math.min(150, Math.round((displayed.sodium / AKG_REFERENCE.sodiumMg) * 100)),
        amountLabel: `${displayed.sodium}mg / ${AKG_REFERENCE.sodiumMg}mg`,
      },
    ];
  }, [displayed]);

  return (
    <section
      aria-labelledby="nutrisi-heading"
      className="pt-10 mt-10 border-t border-zinc-200 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 id="nutrisi-heading" className="font-serif text-2xl font-bold text-zinc-900">
            Informasi Nutrisi &amp; Kalori
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
            Estimasi komposisi gizi berdasarkan acuan Angka Kecukupan Gizi (AKG) 2.150 kkal/hari.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-zinc-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setViewMode('per_serving')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'per_serving'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Per 1 Porsi
          </button>
          <button
            type="button"
            onClick={() => setViewMode('total_batch')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              viewMode === 'total_batch'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Total ({targetServings} Porsi)
          </button>
        </div>
      </div>

      {/* Tabular KPI Nutrition Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="border border-zinc-200 rounded-xl p-4 bg-zinc-50/70">
          <p className="text-xs text-zinc-500">Energi</p>
          <p className="text-xl font-semibold text-zinc-900 mt-1 tabular-nums">
            {displayed.calories} <span className="text-xs font-normal text-zinc-500">kkal</span>
          </p>
        </div>
        <div className="border border-zinc-200 rounded-xl p-4 bg-white">
          <p className="text-xs text-zinc-500">Protein</p>
          <p className="text-xl font-semibold text-emerald-800 mt-1 tabular-nums">
            {displayed.protein} <span className="text-xs font-normal text-zinc-500">g</span>
          </p>
        </div>
        <div className="border border-zinc-200 rounded-xl p-4 bg-white">
          <p className="text-xs text-zinc-500">Karbohidrat</p>
          <p className="text-xl font-semibold text-amber-700 mt-1 tabular-nums">
            {displayed.carbs} <span className="text-xs font-normal text-zinc-500">g</span>
          </p>
        </div>
        <div className="border border-zinc-200 rounded-xl p-4 bg-white">
          <p className="text-xs text-zinc-500">Lemak</p>
          <p className="text-xl font-semibold text-zinc-800 mt-1 tabular-nums">
            {displayed.fat} <span className="text-xs font-normal text-zinc-500">g</span>
          </p>
        </div>
        <div className="border border-zinc-200 rounded-xl p-4 bg-white">
          <p className="text-xs text-zinc-500">Serat</p>
          <p className="text-xl font-semibold text-zinc-900 mt-1 tabular-nums">
            {displayed.fiber} <span className="text-xs font-normal text-zinc-500">g</span>
          </p>
        </div>
        <div className="border border-zinc-200 rounded-xl p-4 bg-white">
          <p className="text-xs text-zinc-500">Gula / Natrium</p>
          <p className="text-sm font-semibold text-zinc-900 mt-1.5 tabular-nums">
            {displayed.sugar}g <span className="text-zinc-400">·</span> {displayed.sodium}mg
          </p>
        </div>
      </div>

      {/* Recharts Two-Chart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chart 1: Calorie Contribution Donut */}
        <div className="lg:col-span-5 border border-zinc-200 rounded-xl p-5 bg-white flex flex-col">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-zinc-900">Proporsi Energi Makronutrisi</h3>
            <p className="text-xs text-zinc-500">Distribusi sumber kalori (kkal)</p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={macroCalorieData}
                  dataKey="kcal"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {macroCalorieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name, props) => [
                    `${value} kkal (${props?.payload?.grams ?? 0}g · ${props?.payload?.pct ?? 0}%)`,
                    String(name),
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e4e4e7',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-zinc-100 text-xs">
            {macroCalorieData.map((item) => (
              <div key={item.name} className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-zinc-600">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate">{item.name}</span>
                </div>
                <p className="font-semibold text-zinc-900 tabular-nums">
                  {item.pct}% ({item.grams}g)
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Chart 2: % Daily Reference Bar Chart */}
        <div className="lg:col-span-7 border border-zinc-200 rounded-xl p-5 bg-white flex flex-col">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-zinc-900">
              Pemenuhan Kebutuhan Harian (% AKG)
            </h3>
            <p className="text-xs text-zinc-500">
              Persentase kontribusi terhadap kebutuhan gizi harian dewasa
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={akgComparisonData}
                margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                <XAxis
                  dataKey="nutrient"
                  tick={{ fill: '#52525b', fontSize: 12 }}
                  axisLine={{ stroke: '#e4e4e7' }}
                  tickLine={false}
                />
                <YAxis
                  unit="%"
                  tick={{ fill: '#52525b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  domain={[0, 'dataMax + 15']}
                />
                <Tooltip
                  formatter={(value, _name, props) => [
                    `${value}% AKG (${props?.payload?.amountLabel ?? ''})`,
                    'Kecukupan',
                  ]}
                  cursor={{ fill: '#f4f4f5' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e4e4e7',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                  }}
                />
                <Bar dataKey="akgPct" fill="#15803D" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
};
