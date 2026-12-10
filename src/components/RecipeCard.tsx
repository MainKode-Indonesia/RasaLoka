import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, Heart } from 'lucide-react';
import type { Recipe } from '../types/recipe';
import { RecipeImage } from './RecipeImage';

interface RecipeCardProps {
  recipe: Recipe;
  isFavorited: boolean;
  onToggleFavorite: (recipe: Recipe) => void;
}

export const RecipeCard: React.FC<RecipeCardProps> = ({
  recipe,
  isFavorited,
  onToggleFavorite,
}) => {
  const totalMinutes = recipe.prepMinutes + recipe.cookMinutes;
  const categoryLabel = recipe.category === 'tradisional' ? 'Tradisional' : 'Modern';

  return (
    <article className="group bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden">
        <Link to={`/resep/${recipe.slug}`} className="block w-full h-full">
          <RecipeImage
            imageUrl={recipe.imageUrl}
            illustrationKey={recipe.illustrationKey}
            title={recipe.title}
            category={recipe.category}
            className="transition-transform duration-200 ease-out group-hover:scale-[1.03]"
          />
        </Link>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            onToggleFavorite(recipe);
          }}
          aria-label={isFavorited ? `Hapus ${recipe.title} dari favorit` : `Simpan ${recipe.title} ke favorit`}
          className={`absolute top-3 right-3 w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
            isFavorited
              ? 'bg-emerald-700 text-white'
              : 'bg-white/95 text-zinc-700 hover:bg-white hover:text-emerald-700'
          }`}
        >
          <Heart className={`w-5 h-5 ${isFavorited ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        {/* Clean unboxed metadata with typographic separator */}
        <div className="flex items-center gap-2 text-xs text-zinc-500 mb-2 truncate">
          <span className="font-medium text-emerald-800">{categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{recipe.regionOrOrigin}</span>
          <span aria-hidden="true">·</span>
          <span>{recipe.difficulty}</span>
        </div>

        <Link
          to={`/resep/${recipe.slug}`}
          className="font-serif text-lg font-semibold text-zinc-900 group-hover:text-emerald-800 transition-colors leading-snug mb-2 line-clamp-2"
        >
          {recipe.title}
        </Link>

        <p className="text-sm text-zinc-600 leading-relaxed line-clamp-2 mb-5 flex-1">
          {recipe.subtitle}
        </p>

        <div className="pt-3.5 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-600">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
            <span>{totalMinutes} menit</span>
            <span aria-hidden="true">·</span>
            <span>{recipe.servings} porsi</span>
          </span>

          <Link
            to={`/resep/${recipe.slug}`}
            className="font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0"
          >
            Panduan Masak
          </Link>
        </div>
      </div>
    </article>
  );
};
