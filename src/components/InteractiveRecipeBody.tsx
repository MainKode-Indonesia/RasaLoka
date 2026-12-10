import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Heart,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Users,
  X,
} from 'lucide-react';
import { formatAmount, type Recipe } from '../types/recipe';
import { NutritionCharts } from './NutritionCharts';
import { RecipeImage } from './RecipeImage';

function playCompletionChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.45);
    });
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface InteractiveRecipeBodyProps {
  recipe: Recipe;
  isFavorited?: boolean;
  onToggleFavorite?: () => void;
  extraAction?: React.ReactNode;
  hideFavoriteButton?: boolean;
}

export const InteractiveRecipeBody: React.FC<InteractiveRecipeBodyProps> = ({
  recipe,
  isFavorited = false,
  onToggleFavorite,
  extraAction,
  hideFavoriteButton = false,
}) => {
  const [targetServings, setTargetServings] = useState<number>(recipe.servings || 2);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  const [guidedModeOpen, setGuidedModeOpen] = useState(false);
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  const [timerStepIdx, setTimerStepIdx] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerFinishedStep, setTimerFinishedStep] = useState<number | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    setTargetServings(recipe.servings || 2);
    const saved = localStorage.getItem(`rasaloka_progress_${recipe.id}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as {
          ingredients?: Record<number, boolean>;
          steps?: Record<number, boolean>;
        };
        setCheckedIngredients(parsed.ingredients || {});
        setCompletedSteps(parsed.steps || {});
      } catch {
        setCheckedIngredients({});
        setCompletedSteps({});
      }
    } else {
      setCheckedIngredients({});
      setCompletedSteps({});
    }
  }, [recipe.id, recipe.servings]);

  useEffect(() => {
    localStorage.setItem(
      `rasaloka_progress_${recipe.id}`,
      JSON.stringify({ ingredients: checkedIngredients, steps: completedSteps }),
    );
  }, [checkedIngredients, completedSteps, recipe.id]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerFinishedStep(timerStepIdx);
          playCompletionChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning, timerStepIdx]);

  useEffect(() => {
    return () => {
      if (wakeLockRef.current) {
        void wakeLockRef.current.release();
      }
    };
  }, []);

  const multiplier = targetServings / Math.max(1, recipe.servings);
  const completedStepCount = recipe.steps.filter((_, idx) => completedSteps[idx]).length;

  const startStepTimer = (stepIdx: number, minutes: number) => {
    setTimerFinishedStep(null);
    if (timerStepIdx === stepIdx && remainingSeconds > 0) {
      setTimerRunning((prev) => !prev);
      return;
    }
    setTimerStepIdx(stepIdx);
    setRemainingSeconds(Math.max(1, Math.round(minutes * 60)));
    setTimerRunning(true);
  };

  const resetStepTimer = (stepIdx: number, minutes: number) => {
    setTimerFinishedStep(null);
    setTimerStepIdx(stepIdx);
    setRemainingSeconds(Math.max(1, Math.round(minutes * 60)));
    setTimerRunning(false);
  };

  const toggleWakeLock = async () => {
    if (wakeLockActive && wakeLockRef.current) {
      await wakeLockRef.current.release();
      wakeLockRef.current = null;
      setWakeLockActive(false);
      return;
    }
    try {
      const nav = navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      };
      if (nav.wakeLock) {
        wakeLockRef.current = await nav.wakeLock.request('screen');
        setWakeLockActive(true);
      }
    } catch {
      setWakeLockActive(false);
    }
  };

  const toggleIngredient = (idx: number) => {
    setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleStepDone = (idx: number) => {
    setCompletedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const currentGuidedStep = recipe.steps[activeStepIdx] || recipe.steps[0];

  return (
    <>
      {/* Recipe Overview Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-zinc-200 items-stretch">
        <div className="lg:col-span-6">
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100">
            <RecipeImage
              imageUrl={recipe.imageUrl}
              illustrationKey={recipe.illustrationKey}
              title={recipe.title}
              category={recipe.category}
            />
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 mb-3">
              <span className="font-semibold text-emerald-800">
                {recipe.category === 'tradisional' ? 'Masakan Tradisional' : 'Kreasi Modern'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{recipe.subCategory}</span>
              <span aria-hidden="true">·</span>
              <span>{recipe.regionOrOrigin}</span>
              <span aria-hidden="true">·</span>
              <span>Level {recipe.difficulty}</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-zinc-900 leading-tight mb-4">
              {recipe.title}
            </h1>

            <p className="text-base text-zinc-600 leading-relaxed mb-6">{recipe.subtitle}</p>
          </div>

          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-zinc-200">
              <div>
                <p className="text-xs text-zinc-500 flex items-center gap-1 mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Persiapan</span>
                </p>
                <p className="text-sm font-semibold text-zinc-900 tabular-nums">
                  {recipe.prepMinutes} menit
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500 flex items-center gap-1 mb-1">
                  <Timer className="w-3.5 h-3.5" />
                  <span>Memasak</span>
                </p>
                <p className="text-sm font-semibold text-zinc-900 tabular-nums">
                  {recipe.cookMinutes} menit
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500 flex items-center gap-1 mb-1">
                  <Users className="w-3.5 h-3.5" />
                  <span>Porsi Dasar</span>
                </p>
                <p className="text-sm font-semibold text-zinc-900 tabular-nums">
                  {recipe.servings} porsi
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500 flex items-center gap-1 mb-1">
                  <Flame className="w-3.5 h-3.5" />
                  <span>Energi</span>
                </p>
                <p className="text-sm font-semibold text-zinc-900 tabular-nums">
                  {recipe.calories} kkal
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveStepIdx(0);
                  setGuidedModeOpen(true);
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Mulai Mode Memasak Interaktif</span>
              </button>

              {!hideFavoriteButton && onToggleFavorite && (
                <button
                  type="button"
                  onClick={onToggleFavorite}
                  className={`inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isFavorited
                      ? 'bg-emerald-50 border-emerald-700 text-emerald-800'
                      : 'bg-white border-zinc-300 text-zinc-800 hover:bg-zinc-50'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${isFavorited ? 'fill-emerald-700 text-emerald-700' : ''}`}
                  />
                  <span>{isFavorited ? 'Tersimpan di Favorit' : 'Simpan Favorit'}</span>
                </button>
              )}

              {extraAction}
            </div>
          </div>
        </div>
      </div>

      {/* Ingredients & Cooking Steps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-10">
        {/* Left Column: Ingredients + Scaler */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="border border-zinc-200 rounded-xl p-6 bg-zinc-50/60">
            <div className="flex items-center justify-between gap-4 mb-5">
              <h2 className="font-serif text-xl font-bold text-zinc-900">Bahan-Bahan</h2>
              <div className="inline-flex items-center gap-2 bg-white border border-zinc-200 rounded-lg p-1">
                <button
                  type="button"
                  aria-label="Kurangi jumlah porsi"
                  onClick={() => setTargetServings((p) => Math.max(1, p - 1))}
                  className="w-8 h-8 inline-flex items-center justify-center rounded text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-semibold text-zinc-900 px-1 tabular-nums whitespace-nowrap">
                  {targetServings} porsi
                </span>
                <button
                  type="button"
                  aria-label="Tambah jumlah porsi"
                  onClick={() => setTargetServings((p) => Math.min(50, p + 1))}
                  className="w-8 h-8 inline-flex items-center justify-center rounded text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <p className="text-xs text-zinc-500 mb-4">
              Centang bahan yang sudah Anda siapkan. Takaran otomatis menyesuaikan porsi.
            </p>

            <ul className="divide-y divide-zinc-200">
              {recipe.ingredients.map((ing, idx) => {
                const checked = Boolean(checkedIngredients[idx]);
                const scaled = formatAmount(ing.amount * multiplier);
                return (
                  <li key={`${ing.name}-${idx}`} className="py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleIngredient(idx)}
                      className="w-full text-left flex items-start gap-3 group cursor-pointer"
                    >
                      <span
                        className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          checked
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white border-zinc-300 group-hover:border-emerald-700'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span
                        className={`text-sm leading-relaxed ${
                          checked ? 'line-through text-zinc-400' : 'text-zinc-800'
                        }`}
                      >
                        {(scaled || ing.unit) && (
                          <span className="font-semibold tabular-nums mr-1.5">
                            {scaled} {ing.unit}
                          </span>
                        )}
                        <span>{ing.name}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {recipe.tips && (
            <div className="border border-zinc-200 rounded-xl p-5 bg-white">
              <h3 className="text-sm font-semibold text-zinc-900 mb-2">Catatan Koki</h3>
              <p className="text-sm text-zinc-600 leading-relaxed">{recipe.tips}</p>
            </div>
          )}
        </aside>

        {/* Right Column: Interactive Step-by-step List */}
        <section className="lg:col-span-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200">
            <div>
              <h2 className="font-serif text-2xl font-bold text-zinc-900">
                Langkah Memasak Interaktif
              </h2>
              <p className="text-xs text-zinc-500 mt-1 tabular-nums">
                Progres: {completedStepCount} dari {recipe.steps.length} langkah selesai
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveStepIdx(0);
                setGuidedModeOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Buka Layar Penuh</span>
            </button>
          </div>

          <div className="space-y-4">
            {recipe.steps.map((step, idx) => {
              const isDone = Boolean(completedSteps[idx]);
              const isThisTimerActive = timerStepIdx === idx;
              const displaySecs = isThisTimerActive
                ? remainingSeconds
                : (step.durationMinutes || 0) * 60;

              return (
                <div
                  key={`${step.stepNumber}-${idx}`}
                  className={`border rounded-xl p-5 sm:p-6 transition-colors ${
                    isDone
                      ? 'bg-zinc-50 border-zinc-200'
                      : 'bg-white border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleStepDone(idx)}
                        aria-label={`Tandai langkah ${step.stepNumber} selesai`}
                        className={`w-8 h-8 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 transition-colors cursor-pointer tabular-nums ${
                          isDone
                            ? 'bg-emerald-700 text-white'
                            : 'bg-zinc-100 text-zinc-800 hover:bg-emerald-100'
                        }`}
                      >
                        {isDone ? <Check className="w-4 h-4" /> : step.stepNumber}
                      </button>
                      <h3
                        className={`font-semibold text-base sm:text-lg ${
                          isDone ? 'line-through text-zinc-400' : 'text-zinc-900'
                        }`}
                      >
                        {step.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveStepIdx(idx);
                        setGuidedModeOpen(true);
                      }}
                      className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Fokus langkah
                    </button>
                  </div>

                  <p
                    className={`text-sm sm:text-base leading-relaxed mb-4 ${
                      isDone ? 'text-zinc-400' : 'text-zinc-700'
                    }`}
                  >
                    {step.instruction}
                  </p>

                  {step.tip && (
                    <div className="mb-4 px-4 py-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-600 leading-relaxed">
                      <span className="font-semibold text-zinc-800">Tips: </span>
                      {step.tip}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-100">
                    {step.durationMinutes ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-medium text-zinc-900 tabular-nums px-2.5 py-1 bg-zinc-100 rounded-md">
                          {formatClock(displaySecs)}
                        </span>
                        <button
                          type="button"
                          onClick={() => startStepTimer(idx, step.durationMinutes!)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors cursor-pointer"
                        >
                          {isThisTimerActive && timerRunning ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>Jeda</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              <span>Mulai Timer ({step.durationMinutes} mnt)</span>
                            </>
                          )}
                        </button>
                        {isThisTimerActive && (
                          <button
                            type="button"
                            onClick={() => resetStepTimer(idx, step.durationMinutes!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 border border-zinc-200 rounded-md cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Ulang</span>
                          </button>
                        )}
                        {timerFinishedStep === idx && (
                          <span className="text-xs font-semibold text-amber-700">
                            Waktu selesai!
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-zinc-400">Tanpa timer khusus</span>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleStepDone(idx)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        isDone
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-50'
                      }`}
                    >
                      {isDone ? 'Sudah Selesai' : 'Tandai Selesai'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recharts Nutrition & Calorie Visualization */}
      <NutritionCharts recipe={recipe} targetServings={targetServings} />

      {/* Focused Step-by-Step Guided Cooking Modal */}
      {guidedModeOpen && currentGuidedStep && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/95 text-white flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Mode Memasak Interaktif"
        >
          <div className="border-b border-zinc-800 px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-zinc-400 truncate">{recipe.title}</p>
              <p className="text-sm font-semibold tabular-nums">
                Langkah {activeStepIdx + 1} dari {recipe.steps.length}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {'wakeLock' in navigator && (
                <button
                  type="button"
                  onClick={() => void toggleWakeLock()}
                  className={`hidden sm:inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    wakeLockActive
                      ? 'border-emerald-500 bg-emerald-950 text-emerald-300'
                      : 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {wakeLockActive ? 'Layar Tetap Menyala' : 'Jaga Layar Menyala'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setGuidedModeOpen(false)}
                aria-label="Keluar dari mode memasak"
                className="w-10 h-10 rounded-lg border border-zinc-700 inline-flex items-center justify-center text-zinc-300 hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="h-1 bg-zinc-800 w-full">
            <div
              className="h-full bg-emerald-500 transition-transform duration-200"
              style={{
                width: `${((activeStepIdx + 1) / recipe.steps.length) * 100}%`,
              }}
            />
          </div>

          <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-8 flex items-center justify-center">
            <div className="max-w-2xl w-full space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider uppercase text-emerald-400 tabular-nums">
                  Langkah {currentGuidedStep.stepNumber}
                </span>
                <button
                  type="button"
                  onClick={() => toggleStepDone(activeStepIdx)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    completedSteps[activeStepIdx]
                      ? 'border-emerald-500 bg-emerald-900/60 text-emerald-200'
                      : 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{completedSteps[activeStepIdx] ? 'Selesai' : 'Tandai Selesai'}</span>
                </button>
              </div>

              <h2 className="font-serif text-2xl sm:text-4xl font-bold text-white leading-snug">
                {currentGuidedStep.title}
              </h2>

              <p className="text-base sm:text-xl text-zinc-200 leading-relaxed">
                {currentGuidedStep.instruction}
              </p>

              {currentGuidedStep.tip && (
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-300 leading-relaxed">
                  <span className="font-semibold text-white">Tips Dapur: </span>
                  {currentGuidedStep.tip}
                </div>
              )}

              {currentGuidedStep.durationMinutes && (
                <div className="p-5 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-zinc-400 mb-1">Timer Langkah Ini</p>
                    <p className="font-mono text-3xl font-semibold text-white tabular-nums">
                      {formatClock(
                        timerStepIdx === activeStepIdx
                          ? remainingSeconds
                          : currentGuidedStep.durationMinutes * 60,
                      )}
                    </p>
                    {timerFinishedStep === activeStepIdx && (
                      <p className="text-xs font-medium text-amber-400 mt-1">
                        Timer selesai! Silakan lanjut ke langkah berikutnya.
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        startStepTimer(activeStepIdx, currentGuidedStep.durationMinutes!)
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
                    >
                      {timerStepIdx === activeStepIdx && timerRunning ? (
                        <>
                          <Pause className="w-4 h-4" />
                          <span>Jeda</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" />
                          <span>Mulai</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        resetStepTimer(activeStepIdx, currentGuidedStep.durationMinutes!)
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium border border-zinc-700 text-zinc-300 hover:bg-zinc-800 rounded-lg cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-zinc-800 px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
            <button
              type="button"
              disabled={activeStepIdx === 0}
              onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border border-zinc-700 rounded-lg text-zinc-200 hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Sebelumnya</span>
            </button>

            {activeStepIdx < recipe.steps.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  setCompletedSteps((prev) => ({ ...prev, [activeStepIdx]: true }));
                  setActiveStepIdx((i) => Math.min(recipe.steps.length - 1, i + 1));
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
              >
                <span>Selesai &amp; Lanjut</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCompletedSteps((prev) => ({ ...prev, [activeStepIdx]: true }));
                  setGuidedModeOpen(false);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Selesai Memasak</span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
};
