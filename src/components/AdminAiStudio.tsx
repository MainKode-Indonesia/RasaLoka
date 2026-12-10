import React, { useState } from 'react';
import { ChefHat, Edit3, Loader2, Plus, UploadCloud, X } from 'lucide-react';
import type { RecipeFormPayload } from '../context/AppContext';
import { slugifyRecipeTitle, type Recipe } from '../types/recipe';
import { InteractiveRecipeBody } from './InteractiveRecipeBody';

const PANTRY_SUGGESTIONS = [
  'Ayam',
  'Telur',
  'Tempe',
  'Tahu',
  'Santan',
  'Bawang Merah',
  'Bawang Putih',
  'Serai',
  'Daun Jeruk',
  'Kunyit',
  'Cabai Rawit',
  'Kecap Manis',
  'Ikan Tongkol',
  'Terong',
  'Kangkung',
  'Udang',
];

interface AiApiRecipePayload {
  title: string;
  subtitle: string;
  category: 'tradisional' | 'modern';
  subCategory: string;
  regionOrOrigin: string;
  difficulty: 'Mudah' | 'Sedang' | 'Mahir';
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  calories: number;
  nutrition: {
    proteinGrams: number;
    carbsGrams: number;
    fatGrams: number;
    fiberGrams: number;
    sugarGrams?: number;
    sodiumMg?: number;
  };
  ingredients: Recipe['ingredients'];
  steps: Recipe['steps'];
  tips: string;
}

interface AdminAiStudioProps {
  onLoadToManualForm: (payload: RecipeFormPayload) => void;
  onPublishDirect: (payload: RecipeFormPayload) => Promise<void>;
}

export const AdminAiStudio: React.FC<AdminAiStudioProps> = ({
  onLoadToManualForm,
  onPublishDirect,
}) => {
  const [ingredients, setIngredients] = useState<string[]>([
    'Ayam',
    'Santan',
    'Serai',
    'Daun Jeruk',
    'Kunyit',
  ]);
  const [inputVal, setInputVal] = useState('');
  const [preference, setPreference] = useState('Kreasi Nusantara Autentik');
  const [difficulty, setDifficulty] = useState<'Bebas' | 'Mudah' | 'Sedang' | 'Mahir'>('Bebas');
  const [servings, setServings] = useState(4);

  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [generatedRecipe, setGeneratedRecipe] = useState<Recipe | null>(null);
  const [publishing, setPublishing] = useState(false);

  const addIngredient = (raw: string) => {
    const pieces = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (pieces.length === 0) return;

    setIngredients((prev) => {
      const lower = new Set(prev.map((x) => x.toLowerCase()));
      const additions = pieces.filter((p) => !lower.has(p.toLowerCase()));
      return [...prev, ...additions].slice(0, 25);
    });
    setInputVal('');
  };

  const removeIngredient = (target: string) => {
    setIngredients((prev) => prev.filter((item) => item !== target));
  };

  const toFormPayload = (recipe: Recipe): RecipeFormPayload => ({
    title: recipe.title,
    subtitle: recipe.subtitle,
    category: recipe.category,
    subCategory: recipe.subCategory,
    regionOrOrigin: recipe.regionOrOrigin,
    difficulty: recipe.difficulty,
    prepMinutes: recipe.prepMinutes,
    cookMinutes: recipe.cookMinutes,
    servings: recipe.servings,
    calories: recipe.calories,
    nutrition: recipe.nutrition,
    imageUrl: recipe.imageUrl,
    illustrationKey: recipe.illustrationKey,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
    tips: recipe.tips,
    status: 'published',
    featured: false,
  });

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ingredients.length === 0) {
      setErrorMsg('Tambahkan minimal satu bahan masakan yang tersedia.');
      return;
    }

    setErrorMsg('');
    setGenerating(true);

    try {
      const res = await fetch('/api/ai-recipe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ingredients,
          preference,
          difficulty: difficulty === 'Bebas' ? undefined : difficulty,
          servings,
        }),
      });

      const data = (await res.json()) as { recipe?: AiApiRecipePayload; error?: string };
      if (!res.ok || !data.recipe) {
        throw new Error(data.error || 'Gagal menghasilkan resep dari Gemini API.');
      }

      const raw = data.recipe;
      const cleanCategory = raw.category === 'modern' ? 'modern' : 'tradisional';
      const cleanDiff: Recipe['difficulty'] =
        raw.difficulty === 'Mudah' || raw.difficulty === 'Mahir' ? raw.difficulty : 'Sedang';
      const slug = slugifyRecipeTitle(raw.title || 'kreasi-nusantara');

      const nextRecipe: Recipe = {
        id: `ai-${slug}-${Date.now().toString(36)}`,
        title: raw.title || 'Kreasi Nusantara',
        slug,
        subtitle: raw.subtitle || 'Kreasi masakan Nusantara berbasis bahan pilihan.',
        category: cleanCategory,
        subCategory: raw.subCategory || 'Masakan Utama',
        regionOrOrigin: raw.regionOrOrigin || 'Nusantara',
        difficulty: cleanDiff,
        prepMinutes: Math.max(5, Math.round(raw.prepMinutes || 15)),
        cookMinutes: Math.max(5, Math.round(raw.cookMinutes || 25)),
        servings: Math.max(1, Math.round(raw.servings || servings)),
        calories: Math.max(50, Math.round(raw.calories || 400)),
        nutrition: raw.nutrition,
        imageUrl: '',
        illustrationKey: cleanCategory === 'modern' ? 'pasta' : 'default',
        ingredients: Array.isArray(raw.ingredients) ? raw.ingredients : [],
        steps: Array.isArray(raw.steps)
          ? raw.steps.map((s, idx) => ({
              ...s,
              stepNumber: s.stepNumber || idx + 1,
            }))
          : [],
        tips: raw.tips || '',
        status: 'published',
        featured: false,
        createdBy: 'ai-admin',
      };

      setGeneratedRecipe(nextRecipe);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat menghubungi Gemini AI.',
      );
    } finally {
      setGenerating(false);
    }
  };

  const handlePublish = async () => {
    if (!generatedRecipe) return;
    setPublishing(true);
    setErrorMsg('');
    try {
      await onPublishDirect(toFormPayload(generatedRecipe));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menerbitkan resep.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleGenerate}
        className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5"
      >
        <div>
          <h2 className="font-serif text-lg font-bold text-zinc-900">
            Generator Resep Kreasi Nusantara (Gemini AI)
          </h2>
          <p className="text-xs text-zinc-600 mt-1">
            Masukkan daftar bahan yang ingin diolah. Hasil resep dapat langsung diterbitkan atau
            dimuat ke formulir manual untuk ditambahkan foto dan disunting terlebih dahulu.
          </p>
        </div>

        <div>
          <label
            htmlFor="admin-ai-ingredient-input"
            className="block text-xs font-semibold text-zinc-800 mb-2"
          >
            Bahan yang Tersedia
          </label>
          <div className="flex gap-2">
            <input
              id="admin-ai-ingredient-input"
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addIngredient(inputVal);
                }
              }}
              placeholder="Ketik bahan (misal: daging sapi, kemiri, kluwek) lalu tekan Tambah"
              className="flex-1 px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            <button
              type="button"
              onClick={() => addIngredient(inputVal)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {ingredients.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-md"
              >
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() => removeIngredient(item)}
                  aria-label={`Hapus bahan ${item}`}
                  className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
            {ingredients.length === 0 && (
              <span className="text-xs text-zinc-400">Belum ada bahan dipilih.</span>
            )}
          </div>
        </div>

        <div>
          <p className="text-xs text-zinc-500 mb-2">Tambah cepat bahan Nusantara:</p>
          <div className="flex flex-wrap gap-1.5">
            {PANTRY_SUGGESTIONS.filter(
              (s) => !ingredients.some((i) => i.toLowerCase() === s.toLowerCase()),
            ).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => addIngredient(item)}
                className="px-2.5 py-1 text-xs text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-md transition-colors cursor-pointer"
              >
                + {item}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-zinc-100">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Gaya Masakan</label>
            <select
              value={preference}
              onChange={(e) => setPreference(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
            >
              <option value="Kreasi Nusantara Autentik">Nusantara Autentik</option>
              <option value="Nusantara Modern & Fusion">Nusantara Modern</option>
              <option value="Masakan Rumahan Praktis 30 Menit">Rumahan Cepat</option>
              <option value="Menu Sehat Rendah Minyak">Sehat &amp; Seimbang</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Tingkat Kesulitan
            </label>
            <select
              value={difficulty}
              onChange={(e) =>
                setDifficulty(e.target.value as 'Bebas' | 'Mudah' | 'Sedang' | 'Mahir')
              }
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
            >
              <option value="Bebas">Bebas</option>
              <option value="Mudah">Mudah</option>
              <option value="Sedang">Sedang</option>
              <option value="Mahir">Mahir</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Target Porsi</label>
            <select
              value={servings}
              onChange={(e) => setServings(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg tabular-nums"
            >
              <option value={2}>2 Porsi</option>
              <option value={4}>4 Porsi</option>
              <option value={6}>6 Porsi</option>
            </select>
          </div>
        </div>

        {errorMsg && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={generating || ingredients.length === 0}
          className="w-full sm:w-auto px-6 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Meracik Resep Nusantara...</span>
            </>
          ) : (
            <>
              <ChefHat className="w-4 h-4" />
              <span>Buat Resep Kreasi AI</span>
            </>
          )}
        </button>
      </form>

      {generating && (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center space-y-3">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-700 mx-auto" />
          <p className="text-sm font-medium text-zinc-900">
            Menyusun bahan, langkah memasak, dan profil nutrisi...
          </p>
        </div>
      )}

      {!generating && generatedRecipe && (
        <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-zinc-200">
            <div>
              <p className="text-xs font-semibold text-emerald-800">Pratinjau Hasil Kreasi AI</p>
              <p className="text-xs text-zinc-500 mt-0.5">
                Periksa kembali resep &amp; grafik nutrisi sebelum diterbitkan ke katalog publik.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onLoadToManualForm(toFormPayload(generatedRecipe))}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Edit3 className="w-4 h-4 text-emerald-700" />
                <span>Muat ke Editor Manual &amp; Tambah Foto</span>
              </button>

              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublish()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" />
                <span>{publishing ? 'Menerbitkan...' : 'Langsung Publikasikan'}</span>
              </button>
            </div>
          </div>

          <InteractiveRecipeBody recipe={generatedRecipe} hideFavoriteButton />
        </div>
      )}
    </div>
  );
};
