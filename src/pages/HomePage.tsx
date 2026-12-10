import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Heart, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { RecipeCard } from '../components/RecipeCard';
import { useApp } from '../context/AppContext';
import { HERO_IMAGE_PATH } from '../data/starterRecipes';
import type { Recipe } from '../types/recipe';

type FilterTab = 'semua' | 'tradisional' | 'modern' | 'favorit';
type SortOption = 'featured' | 'fastest' | 'az';

export const HomePage: React.FC = () => {
  const { recipes, recipesLoading, favoriteIds, favorites, user, openAuthModal, toggleFavorite } =
    useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('kategori') as FilterTab) || 'semua';
  const activeTab: FilterTab = ['semua', 'tradisional', 'modern', 'favorit'].includes(initialTab)
    ? initialTab
    : 'semua';

  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('semua');
  const [subCategoryFilter, setSubCategoryFilter] = useState<string>('semua');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const setActiveTab = (tab: FilterTab) => {
    if (tab === 'semua') {
      searchParams.delete('kategori');
    } else {
      searchParams.set('kategori', tab);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const subCategories = useMemo(() => {
    const set = new Set<string>();
    recipes.forEach((r) => {
      if (r.subCategory) set.add(r.subCategory);
    });
    return Array.from(set).sort();
  }, [recipes]);

  const counts = useMemo(() => {
    const trad = recipes.filter((r) => r.category === 'tradisional').length;
    const mod = recipes.filter((r) => r.category === 'modern').length;
    return { total: recipes.length, tradisional: trad, modern: mod };
  }, [recipes]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = recipes.filter((recipe: Recipe) => {
      if (activeTab === 'tradisional' && recipe.category !== 'tradisional') return false;
      if (activeTab === 'modern' && recipe.category !== 'modern') return false;
      if (activeTab === 'favorit' && !favoriteIds.has(recipe.id)) return false;

      if (difficultyFilter !== 'semua' && recipe.difficulty !== difficultyFilter) return false;
      if (subCategoryFilter !== 'semua' && recipe.subCategory !== subCategoryFilter) return false;

      if (q) {
        const matchesTitle = recipe.title.toLowerCase().includes(q);
        const matchesSubtitle = recipe.subtitle.toLowerCase().includes(q);
        const matchesOrigin = recipe.regionOrOrigin.toLowerCase().includes(q);
        const matchesSubCat = recipe.subCategory.toLowerCase().includes(q);
        const matchesIngredients = recipe.ingredients.some((ing) =>
          ing.name.toLowerCase().includes(q),
        );
        if (
          !matchesTitle &&
          !matchesSubtitle &&
          !matchesOrigin &&
          !matchesSubCat &&
          !matchesIngredients
        ) {
          return false;
        }
      }

      return true;
    });

    if (sortBy === 'fastest') {
      return [...list].sort(
        (a, b) => a.prepMinutes + a.cookMinutes - (b.prepMinutes + b.cookMinutes),
      );
    }
    if (sortBy === 'az') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [activeTab, difficultyFilter, favoriteIds, recipes, searchQuery, sortBy, subCategoryFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    difficultyFilter !== 'semua' ||
    subCategoryFilter !== 'semua' ||
    activeTab !== 'semua';

  const resetAllFilters = () => {
    setSearchQuery('');
    setDifficultyFilter('semua');
    setSubCategoryFilter('semua');
    setSortBy('featured');
    setActiveTab('semua');
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Section 1: Split Editorial Hero */}
      <section className="border-b border-zinc-200 bg-zinc-50/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wider uppercase text-emerald-700 mb-3">
                Koleksi Dapur Nusantara &amp; Kontemporer
              </p>
              <h1
                className="font-serif font-bold text-zinc-900 tracking-tight leading-[1.12] mb-5"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
              >
                Masak hidangan otentik dengan panduan langkah yang terukur.
              </h1>
              <p className="text-base text-zinc-600 leading-relaxed max-w-xl mb-8">
                Temukan resep warisan tradisional Indonesia hingga kreasi dapur modern lengkap
                dengan kalkulator porsi otomatis, pencatat bahan, dan timer langkah interaktif.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="#katalog-resep"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Jelajahi Resep</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('favorit');
                    const el = document.getElementById('katalog-resep');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Heart className="w-4 h-4 text-emerald-700" />
                  <span className="tabular-nums">
                    Favorit Tersimpan ({user ? favorites.length : 0})
                  </span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="aspect-[16/10] lg:aspect-auto lg:h-full w-full rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100">
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Hidangan masakan tradisional dan modern RasaLoka"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column summary strip below hero */}
          <div className="mt-10 pt-8 border-t border-zinc-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-zinc-500 mb-1">Total Koleksi Resep</p>
              <p className="text-2xl font-semibold text-zinc-900 tabular-nums">
                {counts.total} Resep
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 mb-1">Masakan Tradisional</p>
              <p className="text-2xl font-semibold text-zinc-900 tabular-nums">
                {counts.tradisional} Hidangan
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 mb-1">Kreasi Modern</p>
              <p className="text-2xl font-semibold text-zinc-900 tabular-nums">
                {counts.modern} Hidangan
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 mb-1">Panduan Memasak</p>
              <p className="text-2xl font-semibold text-zinc-900">Timer &amp; Porsi</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Search, Categories & Recipe Catalog */}
      <main id="katalog-resep" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-zinc-900">
              Katalog Resep Pilihan
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              Cari berdasarkan nama masakan, daerah asal, atau bahan utama yang tersedia di dapur Anda.
            </p>
          </div>

          {/* Search Input */}
          <div className="w-full md:w-96">
            <label htmlFor="recipe-search" className="sr-only">
              Cari resep atau bahan masakan
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3.5 pointer-events-none" />
              <input
                id="recipe-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari rendang, salmon, matcha, santan..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>
        </div>

        {/* Category Tabs & Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 mb-8 border-b border-zinc-200">
          {/* Interactive Segmented Category Tabs */}
          <div
            role="tablist"
            aria-label="Kategori Masakan"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-zinc-100 rounded-lg self-start"
          >
            {(
              [
                { key: 'semua', label: 'Semua' },
                { key: 'tradisional', label: 'Tradisional' },
                { key: 'modern', label: 'Modern' },
                { key: 'favorit', label: `Favorit (${user ? favorites.length : 0})` },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                role="tab"
                aria-selected={activeTab === item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.key
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Secondary Filter Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filter:</span>
            </div>

            <select
              aria-label="Filter jenis hidangan"
              value={subCategoryFilter}
              onChange={(e) => setSubCategoryFilter(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm bg-white border border-zinc-300 rounded-lg text-zinc-700 focus:outline-none focus:ring-2 focus:ring-emerald-700 cursor-pointer"
            >
              <option value="semua">Semua Hidangan</option>
              {subCategories.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter tingkat kesulitan"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm bg-white border border-zinc-300 rounded-lg text-zinc-700 focus:outline-none focus:ring-2 focus:ring-emerald-700 cursor-pointer"
            >
              <option value="semua">Semua Level</option>
              <option value="Mudah">Mudah</option>
              <option value="Sedang">Sedang</option>
              <option value="Mahir">Mahir</option>
            </select>

            <select
              aria-label="Urutkan resep"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3 py-2 text-xs sm:text-sm bg-white border border-zinc-300 rounded-lg text-zinc-700 focus:outline-none focus:ring-2 focus:ring-emerald-700 cursor-pointer"
            >
              <option value="featured">Urutkan: Unggulan</option>
              <option value="fastest">Waktu Tercepat</option>
              <option value="az">Abjad A–Z</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 hover:text-zinc-900 border border-zinc-300 rounded-lg hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Favorites Guest Prompt */}
        {activeTab === 'favorit' && !user ? (
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-10 text-center max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-full bg-white border border-zinc-200 flex items-center justify-center mx-auto mb-4">
              <Heart className="w-5 h-5 text-emerald-700" />
            </div>
            <h3 className="font-serif text-xl font-semibold text-zinc-900 mb-2">
              Simpan Resep Favorit Anda
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed mb-6">
              Masuk atau buat akun menggunakan email dan kata sandi untuk menyimpan koleksi resep
              favorit Anda agar selalu tersedia kapan saja.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="px-5 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
              >
                Masuk dengan Email
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="px-5 py-2.5 text-sm font-medium text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors cursor-pointer"
              >
                Daftar Akun Baru
              </button>
            </div>
          </div>
        ) : recipesLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="border border-zinc-200 rounded-xl overflow-hidden bg-white animate-pulse"
              >
                <div className="aspect-[4/3] bg-zinc-100" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-1/2 bg-zinc-100 rounded" />
                  <div className="h-5 w-4/5 bg-zinc-200 rounded" />
                  <div className="h-4 w-full bg-zinc-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredRecipes.length === 0 ? (
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-10 text-center max-w-xl mx-auto">
            <h3 className="font-serif text-xl font-semibold text-zinc-900 mb-2">
              {activeTab === 'favorit'
                ? 'Belum Ada Resep Favorit'
                : 'Resep Tidak Ditemukan'}
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed mb-6">
              {activeTab === 'favorit'
                ? 'Tekan ikon hati pada resep mana pun untuk menambahkannya ke koleksi pribadi Anda.'
                : 'Coba ubah kata kunci pencarian atau atur ulang filter kategori masakan.'}
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-5 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
            >
              Lihat Semua Resep
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredRecipes.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                isFavorited={favoriteIds.has(recipe.id)}
                onToggleFavorite={(item) => void toggleFavorite(item)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-zinc-200 bg-zinc-50 py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <p>
            &copy; {new Date().getFullYear()} RasaLoka. Katalog Resep Masakan Tradisional &amp; Modern.
          </p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('tradisional')}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Masakan Tradisional
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('modern')}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Kreasi Modern
            </button>
            <Link to="/admin" className="hover:text-zinc-900">
              Kelola di /admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
