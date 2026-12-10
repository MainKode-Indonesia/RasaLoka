import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Navbar: React.FC = () => {
  const { user, userProfile, openAuthModal } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleCategoryNav = (category: 'semua' | 'tradisional' | 'modern' | 'favorit') => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate(`/?kategori=${category}`);
    } else {
      navigate(`/?kategori=${category}`, { replace: true });
      const el = document.getElementById('katalog-resep');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const currentKategori = new URLSearchParams(location.search).get('kategori') || 'semua';

  const accountLabel =
    userProfile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Akun Saya';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 rounded"
        >
          RasaLoka
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Navigasi Utama"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600"
        >
          <button
            type="button"
            onClick={() => handleCategoryNav('semua')}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer hover:text-zinc-900 ${
              location.pathname === '/' && currentKategori === 'semua'
                ? 'text-zinc-900 underline underline-offset-8 decoration-emerald-700 decoration-2'
                : ''
            }`}
          >
            Semua Resep
          </button>
          <button
            type="button"
            onClick={() => handleCategoryNav('tradisional')}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer hover:text-zinc-900 ${
              location.pathname === '/' && currentKategori === 'tradisional'
                ? 'text-zinc-900 underline underline-offset-8 decoration-emerald-700 decoration-2'
                : ''
            }`}
          >
            Tradisional
          </button>
          <button
            type="button"
            onClick={() => handleCategoryNav('modern')}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer hover:text-zinc-900 ${
              location.pathname === '/' && currentKategori === 'modern'
                ? 'text-zinc-900 underline underline-offset-8 decoration-emerald-700 decoration-2'
                : ''
            }`}
          >
            Modern
          </button>
          <button
            type="button"
            onClick={() => handleCategoryNav('favorit')}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer hover:text-zinc-900 ${
              location.pathname === '/' && currentKategori === 'favorit'
                ? 'text-zinc-900 underline underline-offset-8 decoration-emerald-700 decoration-2'
                : ''
            }`}
          >
            Favorit
          </button>
          <Link
            to="/admin"
            className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-zinc-900 ${
              location.pathname === '/admin'
                ? 'text-zinc-900 underline underline-offset-8 decoration-emerald-700 decoration-2'
                : ''
            }`}
          >
            Admin
          </Link>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="hidden md:inline-flex items-center px-4 py-2 text-sm font-medium text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 max-w-[160px] truncate cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <span className="truncate">{accountLabel}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="hidden md:inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              Masuk Akun
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            className="md:hidden w-11 h-11 inline-flex items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-zinc-200 bg-white px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleCategoryNav('semua')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 rounded-lg cursor-pointer"
          >
            Semua Resep
          </button>
          <button
            type="button"
            onClick={() => handleCategoryNav('tradisional')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 rounded-lg cursor-pointer"
          >
            Masakan Tradisional
          </button>
          <button
            type="button"
            onClick={() => handleCategoryNav('modern')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 rounded-lg cursor-pointer"
          >
            Masakan Modern
          </button>
          <button
            type="button"
            onClick={() => handleCategoryNav('favorit')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 rounded-lg cursor-pointer"
          >
            Resep Favorit
          </button>
          <Link
            to="/admin"
            onClick={() => setMobileOpen(false)}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 rounded-lg"
          >
            Panel Admin
          </Link>
          <div className="pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openAuthModal('login');
              }}
              className="w-full px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
            >
              {user ? `Akun: ${accountLabel}` : 'Masuk / Daftar Akun'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
