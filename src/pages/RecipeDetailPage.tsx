import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { InteractiveRecipeBody } from '../components/InteractiveRecipeBody';
import { useApp } from '../context/AppContext';
import type { Recipe } from '../types/recipe';

export const RecipeDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { recipes, favoriteIds, toggleFavorite } = useApp();

  const recipe: Recipe | undefined = useMemo(
    () => recipes.find((r) => r.slug === slug || r.id === slug),
    [recipes, slug],
  );

  if (!recipe) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-serif text-2xl font-bold text-zinc-900 mb-3">Resep Tidak Ditemukan</h1>
        <p className="text-sm text-zinc-600 mb-6">
          Resep yang Anda cari mungkin telah dipindahkan atau dihapus.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="mb-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 hover:text-zinc-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Katalog Resep</span>
          </Link>
        </div>

        <InteractiveRecipeBody
          recipe={recipe}
          isFavorited={favoriteIds.has(recipe.id)}
          onToggleFavorite={() => void toggleFavorite(recipe)}
        />
      </div>
    </div>
  );
};
