import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ChefHat,
  Copy,
  Database,
  Edit3,
  Eye,
  EyeOff,
  FilePlus2,
  ImagePlus,
  LayoutGrid,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { AdminAiStudio } from '../components/AdminAiStudio';
import { RecipeImage } from '../components/RecipeImage';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  mapFirebaseAuthError,
  useApp,
  type RecipeFormPayload,
} from '../context/AppContext';
import { FIRESTORE_DATABASE_ID } from '../lib/firebase';
import {
  RECIPE_LIMITS,
  type AdminRecord,
  type CookingStep,
  type IngredientItem,
  type Recipe,
} from '../types/recipe';

type AdminTab = 'recipes' | 'upload' | 'ai' | 'admins';

function createEmptyForm(): RecipeFormPayload {
  return {
    title: '',
    subtitle: '',
    category: 'tradisional',
    subCategory: 'Masakan Utama',
    regionOrOrigin: '',
    difficulty: 'Sedang',
    prepMinutes: 15,
    cookMinutes: 30,
    servings: 4,
    calories: 380,
    nutrition: {
      proteinGrams: 22,
      carbsGrams: 38,
      fatGrams: 14,
      fiberGrams: 4,
    },
    imageUrl: '',
    illustrationKey: 'default',
    ingredients: [{ name: '', amount: 100, unit: 'gram' }],
    steps: [{ stepNumber: 1, title: '', instruction: '', durationMinutes: 5, tip: '' }],
    tips: '',
    status: 'published',
    featured: false,
  };
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const maxWidth = 800;
        const maxHeight = 600;
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 280000 && quality > 0.35) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        if (dataUrl.length > RECIPE_LIMITS.IMAGE_MAX) {
          reject(new Error('Ukuran gambar masih terlalu besar setelah kompresi. Gunakan foto yang lebih kecil.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AdminPage: React.FC = () => {
  const {
    user,
    authReady,
    isAdmin,
    adminCheckReady,
    allRecipesAdmin,
    loginWithEmail,
    resendVerification,
    logout,
    refreshAdminRecipes,
    saveRecipe,
    deleteRecipeById,
    seedStarterRecipes,
    listAdmins,
    grantAdmin,
    revokeAdmin,
    recheckAdminStatus,
  } = useApp();

  // Admin Login Form State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [copiedUid, setCopiedUid] = useState(false);

  // Admin Console State
  const [activeTab, setActiveTab] = useState<AdminTab>('recipes');
  const [adminSearch, setAdminSearch] = useState('');
  const [adminFilterCat, setAdminFilterCat] = useState<'all' | 'tradisional' | 'modern' | 'draft'>('all');
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(null);
  const [form, setForm] = useState<RecipeFormPayload>(createEmptyForm);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Admins list state
  const [adminsList, setAdminsList] = useState<AdminRecord[]>([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');

  useEffect(() => {
    if (isAdmin) {
      void refreshAdminRecipes();
      void listAdmins().then(setAdminsList).catch(() => setAdminsList([]));
    }
  }, [isAdmin, listAdmins, refreshAdminRecipes]);

  const stats = useMemo(() => {
    const total = allRecipesAdmin.length;
    const published = allRecipesAdmin.filter((r) => r.status === 'published').length;
    const trad = allRecipesAdmin.filter((r) => r.category === 'tradisional').length;
    const mod = allRecipesAdmin.filter((r) => r.category === 'modern').length;
    return { total, published, trad, mod };
  }, [allRecipesAdmin]);

  const filteredAdminRecipes = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return allRecipesAdmin.filter((r) => {
      if (adminFilterCat === 'tradisional' && r.category !== 'tradisional') return false;
      if (adminFilterCat === 'modern' && r.category !== 'modern') return false;
      if (adminFilterCat === 'draft' && r.status !== 'draft') return false;
      if (q) {
        return (
          r.title.toLowerCase().includes(q) ||
          r.regionOrOrigin.toLowerCase().includes(q) ||
          r.subCategory.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [adminFilterCat, adminSearch, allRecipesAdmin]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    setAuthLoading(true);
    try {
      await loginWithEmail(loginEmail, loginPass);
      await recheckAdminStatus();
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCopyUid = async () => {
    if (!user) return;
    await navigator.clipboard.writeText(user.uid);
    setCopiedUid(true);
    window.setTimeout(() => setCopiedUid(false), 2000);
  };

  const startNewRecipe = () => {
    setEditingRecipeId(null);
    setForm(createEmptyForm());
    setStatusBanner(null);
    setActiveTab('upload');
  };

  const startEditRecipe = (recipe: Recipe) => {
    setEditingRecipeId(recipe.id);
    setForm({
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
      nutrition: recipe.nutrition
        ? { ...recipe.nutrition }
        : { proteinGrams: 22, carbsGrams: 38, fatGrams: 14, fiberGrams: 4 },
      imageUrl: recipe.imageUrl,
      illustrationKey: recipe.illustrationKey || 'default',
      ingredients:
        recipe.ingredients.length > 0
          ? recipe.ingredients.map((i) => ({ ...i }))
          : [{ name: '', amount: 100, unit: 'gram' }],
      steps:
        recipe.steps.length > 0
          ? recipe.steps.map((s) => ({ ...s }))
          : [{ stepNumber: 1, title: '', instruction: '', durationMinutes: 5, tip: '' }],
      tips: recipe.tips || '',
      status: recipe.status,
      featured: recipe.featured,
    });
    setStatusBanner(null);
    setActiveTab('upload');
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusBanner(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      setForm((prev) => ({ ...prev, imageUrl: compressed }));
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memproses foto.',
      });
    }
  };

  const updateIngredient = (idx: number, patch: Partial<IngredientItem>) => {
    setForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const updateStep = (idx: number, patch: Partial<CookingStep>) => {
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);

    const validIngredients = form.ingredients.filter((i) => i.name.trim().length > 0);
    const validSteps = form.steps.filter(
      (s) => s.title.trim().length > 0 && s.instruction.trim().length > 0,
    );

    if (form.title.trim().length < 2) {
      setStatusBanner({ type: 'err', text: 'Judul resep minimal 2 karakter.' });
      return;
    }
    if (validIngredients.length === 0) {
      setStatusBanner({ type: 'err', text: 'Tambahkan minimal 1 bahan masakan.' });
      return;
    }
    if (validSteps.length === 0) {
      setStatusBanner({ type: 'err', text: 'Tambahkan minimal 1 langkah memasak lengkap.' });
      return;
    }

    setSaving(true);
    try {
      await saveRecipe(
        {
          ...form,
          ingredients: validIngredients,
          steps: validSteps,
        },
        editingRecipeId || undefined,
      );
      setStatusBanner({
        type: 'ok',
        text: editingRecipeId
          ? 'Perubahan resep berhasil disimpan ke database.'
          : 'Resep baru berhasil diunggah ke database.',
      });
      setEditingRecipeId(null);
      setForm(createEmptyForm());
      setActiveTab('recipes');
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan resep.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (recipe: Recipe) => {
    try {
      await saveRecipe(
        {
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
          ...(recipe.nutrition ? { nutrition: recipe.nutrition } : {}),
          imageUrl: recipe.imageUrl,
          illustrationKey: recipe.illustrationKey,
          ingredients: recipe.ingredients,
          steps: recipe.steps,
          tips: recipe.tips,
          status: recipe.status === 'published' ? 'draft' : 'published',
          featured: recipe.featured,
        },
        recipe.id,
      );
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengubah status publikasi.',
      });
    }
  };

  const handleSeedStarter = async () => {
    setSeeding(true);
    setStatusBanner(null);
    try {
      const added = await seedStarterRecipes();
      setStatusBanner({
        type: 'ok',
        text:
          added > 0
            ? `${added} resep kurasi awal berhasil ditambahkan ke database ${FIRESTORE_DATABASE_ID}.`
            : 'Semua 6 resep kurasi awal sudah tersedia di database.',
      });
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengimpor resep awal.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleGrantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim() || !newAdminEmail.trim()) return;
    setStatusBanner(null);
    try {
      await grantAdmin(newAdminUid, newAdminEmail);
      setNewAdminUid('');
      setNewAdminEmail('');
      const updated = await listAdmins();
      setAdminsList(updated);
      setStatusBanner({ type: 'ok', text: 'Akses admin baru berhasil ditambahkan.' });
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menambahkan admin.',
      });
    }
  };

  // Loading state while auth checks
  if (!authReady || (user && !adminCheckReady)) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-zinc-50 px-4">
        <div className="text-sm text-zinc-500">Memeriksa sesi admin...</div>
      </div>
    );
  }

  // Gate 1: Not signed in -> Email & Password Admin Login
  if (!user) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-zinc-50 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 shadow-sm">
          <div className="mb-6">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 mb-4"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>
            <h1 className="font-serif text-2xl font-bold text-zinc-900">
              Masuk Panel Admin
            </h1>
            <p className="text-sm text-zinc-600 mt-1">
              Gunakan email dan kata sandi admin untuk mengelola resep serta unggah hidangan baru.
            </p>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Email Admin
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@email.com"
                className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full px-3.5 py-2.5 pr-10 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  aria-label={showPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  className="absolute right-2 top-1.5 w-8 h-8 inline-flex items-center justify-center text-zinc-500 hover:text-zinc-800 cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {authLoading ? 'Memverifikasi...' : 'Masuk ke /admin'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-zinc-100 text-xs text-zinc-500 leading-relaxed">
            Database terhubung: <span className="font-mono text-zinc-700">{FIRESTORE_DATABASE_ID}</span>
          </div>
        </div>
      </div>
    );
  }

  // Gate 2: Signed in, but not yet authorized as admin
  if (!isAdmin) {
    const isBootstrapEmail = user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-zinc-50 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="font-serif text-2xl font-bold text-zinc-900">
              Verifikasi Akses Admin
            </h1>
            <p className="text-sm text-zinc-600 mt-1">
              Anda saat ini masuk sebagai <span className="font-medium text-zinc-900">{user.email}</span>,
              namun akun ini belum memiliki izin admin di database{' '}
              <span className="font-mono text-zinc-800">{FIRESTORE_DATABASE_ID}</span>.
            </p>
          </div>

          {isBootstrapEmail && !user.emailVerified && (
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 space-y-3">
              <p className="text-xs text-amber-900 leading-relaxed">
                Email utama admin (<span className="font-semibold">{BOOTSTRAP_ADMIN_EMAIL}</span>)
                membutuhkan verifikasi email terlebih dahulu sebelum otomatis aktif sebagai admin.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setAuthNotice('');
                    setAuthError('');
                    try {
                      await resendVerification();
                      setAuthNotice('Link verifikasi dikirim ke email Anda. Setelah klik link di email, tekan Periksa Ulang Status.');
                    } catch (err) {
                      setAuthError(mapFirebaseAuthError(err));
                    }
                  }}
                  className="px-3.5 py-2 text-xs font-medium bg-amber-700 hover:bg-amber-800 text-white rounded-lg cursor-pointer"
                >
                  Kirim Email Verifikasi
                </button>
                <button
                  type="button"
                  onClick={() => void recheckAdminStatus()}
                  className="px-3.5 py-2 text-xs font-medium bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 rounded-lg cursor-pointer"
                >
                  Periksa Ulang Status
                </button>
              </div>
            </div>
          )}

          <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2.5">
            <p className="text-xs font-semibold text-zinc-800">
              Opsi Aktivasi Melalui Firebase Console:
            </p>
            <ol className="text-xs text-zinc-600 space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>
                Buka Firestore database <span className="font-mono text-zinc-900">{FIRESTORE_DATABASE_ID}</span>.
              </li>
              <li>
                Buat dokumen pada koleksi <span className="font-mono text-zinc-900">admins</span> dengan ID dokumen UID berikut:
              </li>
            </ol>
            <div className="flex items-center gap-2 bg-white border border-zinc-300 rounded-lg px-3 py-2">
              <code className="text-xs font-mono text-zinc-900 flex-1 truncate">{user.uid}</code>
              <button
                type="button"
                onClick={() => void handleCopyUid()}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUid ? 'Tersalin' : 'Salin UID'}</span>
              </button>
            </div>
            <p className="text-xs text-zinc-500">
              Isi field: <span className="font-mono">uid</span> (string),{' '}
              <span className="font-mono">email</span> (string), dan{' '}
              <span className="font-mono">grantedAt</span> (timestamp).
            </p>
          </div>

          {authNotice && (
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
              {authNotice}
            </p>
          )}
          {authError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {authError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => void recheckAdminStatus()}
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
            >
              Muat Ulang Akses Admin
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-zinc-700 border border-zinc-300 hover:bg-zinc-50 rounded-lg cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar &amp; Ganti Akun</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Gate 3: Full Admin Console Workspace
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-zinc-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-zinc-200 shrink-0">
        <div className="p-4 lg:p-6 space-y-6">
          <div>
            <p className="text-xs font-medium text-zinc-500">Masuk sebagai Admin</p>
            <p className="text-sm font-semibold text-zinc-900 truncate mt-0.5">{user.email}</p>
            <p className="text-xs font-mono text-zinc-500 truncate mt-1">{FIRESTORE_DATABASE_ID}</p>
          </div>

          <nav aria-label="Menu Admin" className="flex lg:flex-col gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('recipes')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'recipes'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>Kelola Resep</span>
            </button>

            <button
              type="button"
              onClick={startNewRecipe}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'upload'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
              }`}
            >
              <FilePlus2 className="w-4 h-4 shrink-0" />
              <span>{editingRecipeId ? 'Edit Resep' : 'Input Menu Manual'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusBanner(null);
                setActiveTab('ai');
              }}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'ai'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
              }`}
            >
              <ChefHat className="w-4 h-4 shrink-0" />
              <span>Kreasi Resep AI</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('admins')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'admins'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Kelola Akses Admin</span>
            </button>
          </nav>

          <div className="hidden lg:block pt-4 border-t border-zinc-200 space-y-2">
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 rounded-lg cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar Admin</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full">
        {/* Contextual Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-zinc-200">
          <div>
            <p className="text-xs text-zinc-500">
              Panel Admin /{' '}
              <span className="text-zinc-800 font-medium">
                {activeTab === 'recipes'
                  ? 'Daftar Resep'
                  : activeTab === 'upload'
                    ? editingRecipeId
                      ? 'Sunting Resep'
                      : 'Input Menu Manual'
                    : activeTab === 'ai'
                      ? 'Kreasi Resep AI'
                      : 'Akses Admin'}
              </span>
            </p>
            <h1 className="font-serif text-2xl font-bold text-zinc-900 mt-1">
              {activeTab === 'recipes'
                ? 'Manajemen Koleksi Resep'
                : activeTab === 'upload'
                  ? editingRecipeId
                    ? 'Edit Resep Masakan'
                    : 'Input Menu Resep Manual'
                  : activeTab === 'ai'
                    ? 'Kreasi Resep Nusantara AI'
                    : 'Pengaturan Akun Admin'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {activeTab !== 'upload' && (
              <button
                type="button"
                onClick={startNewRecipe}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Input Manual</span>
              </button>
            )}
            {activeTab !== 'ai' && (
              <button
                type="button"
                onClick={() => {
                  setStatusBanner(null);
                  setActiveTab('ai');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ChefHat className="w-4 h-4" />
                <span>Kreasi AI</span>
              </button>
            )}
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedStarter()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-4 h-4 text-emerald-700" />
              <span>{seeding ? 'Mengimpor...' : 'Impor 6 Resep Awal'}</span>
            </button>
          </div>
        </div>

        {statusBanner && (
          <div
            className={`mb-6 px-4 py-3 rounded-lg border text-sm ${
              statusBanner.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {statusBanner.text}
          </div>
        )}

        {/* TAB 1: RECIPES LIST */}
        {activeTab === 'recipes' && (
          <div className="space-y-6">
            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-zinc-200 rounded-xl p-4">
                <p className="text-xs text-zinc-500">Total di Database</p>
                <p className="text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
                  {stats.total}
                </p>
              </div>
              <div className="bg-white border border-zinc-200 rounded-xl p-4">
                <p className="text-xs text-zinc-500">Dipublikasikan</p>
                <p className="text-2xl font-semibold text-emerald-700 mt-1 tabular-nums">
                  {stats.published}
                </p>
              </div>
              <div className="bg-white border border-zinc-200 rounded-xl p-4">
                <p className="text-xs text-zinc-500">Tradisional</p>
                <p className="text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
                  {stats.trad}
                </p>
              </div>
              <div className="bg-white border border-zinc-200 rounded-xl p-4">
                <p className="text-xs text-zinc-500">Modern</p>
                <p className="text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
                  {stats.mod}
                </p>
              </div>
            </div>

            {/* Search & Filter Toolbar */}
            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3 pointer-events-none" />
                <input
                  type="search"
                  value={adminSearch}
                  onChange={(e) => setAdminSearch(e.target.value)}
                  placeholder="Cari judul, asal daerah, atau kategori..."
                  className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg self-start">
                {(
                  [
                    { key: 'all', label: 'Semua' },
                    { key: 'tradisional', label: 'Tradisional' },
                    { key: 'modern', label: 'Modern' },
                    { key: 'draft', label: 'Draft' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setAdminFilterCat(item.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      adminFilterCat === item.key
                        ? 'bg-white text-zinc-900 shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Recipes Table */}
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              {filteredAdminRecipes.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm font-medium text-zinc-900">
                    Belum ada resep di database {FIRESTORE_DATABASE_ID}.
                  </p>
                  <p className="text-xs text-zinc-500 max-w-md mx-auto">
                    Klik &ldquo;Impor 6 Resep Awal&rdquo; untuk mengisi koleksi perdana, atau klik
                    &ldquo;Unggah Resep&rdquo; untuk menambahkan resep buatan Anda sendiri.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500">
                        <th className="py-3 px-4">Resep</th>
                        <th className="py-3 px-4">Kategori</th>
                        <th className="py-3 px-4 text-right">Durasi</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 text-sm">
                      {filteredAdminRecipes.map((recipe) => (
                        <tr key={recipe.id} className="hover:bg-zinc-50/70">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3 min-w-[220px]">
                              <div className="w-14 h-11 rounded-md overflow-hidden border border-zinc-200 shrink-0 bg-zinc-100">
                                <RecipeImage
                                  imageUrl={recipe.imageUrl}
                                  illustrationKey={recipe.illustrationKey}
                                  title={recipe.title}
                                  category={recipe.category}
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-zinc-900 truncate max-w-[260px]">
                                  {recipe.title}
                                </p>
                                <p className="text-xs text-zinc-500 truncate">
                                  {recipe.regionOrOrigin} · {recipe.subCategory}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-zinc-700 whitespace-nowrap">
                            {recipe.category === 'tradisional' ? 'Tradisional' : 'Modern'}
                          </td>
                          <td className="py-3 px-4 text-right text-zinc-700 tabular-nums whitespace-nowrap">
                            {recipe.prepMinutes + recipe.cookMinutes} mnt
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => void handleTogglePublish(recipe)}
                              className={`text-xs font-medium px-2.5 py-1 rounded border cursor-pointer ${
                                recipe.status === 'published'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                              }`}
                            >
                              {recipe.status === 'published' ? 'Dipublikasikan' : 'Draft'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {confirmDeleteId === recipe.id ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteRecipeById(recipe.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2.5 py-1 text-xs font-medium border border-zinc-300 text-zinc-700 rounded hover:bg-zinc-50 cursor-pointer"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEditRecipe(recipe)}
                                  aria-label={`Edit ${recipe.title}`}
                                  className="p-2 text-zinc-600 hover:text-emerald-700 hover:bg-zinc-100 rounded-md cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(recipe.id)}
                                  aria-label={`Hapus ${recipe.title}`}
                                  className="p-2 text-zinc-600 hover:text-red-600 hover:bg-zinc-100 rounded-md cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: UPLOAD / EDIT RECIPE */}
        {activeTab === 'upload' && (
          <form onSubmit={handleSaveRecipe} className="space-y-8 bg-white border border-zinc-200 rounded-xl p-6 sm:p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Judul Resep *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={RECIPE_LIMITS.TITLE_MAX}
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Contoh: Rawon Daging Khas Surabaya"
                  className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Ringkasan Singkat *
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={2}
                  maxLength={RECIPE_LIMITS.SUBTITLE_MAX}
                  value={form.subtitle}
                  onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                  placeholder="Deskripsikan cita rasa dan karakter hidangan dalam 1–2 kalimat."
                  className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Kategori Utama *
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      category: e.target.value as 'tradisional' | 'modern',
                    }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                >
                  <option value="tradisional">Masakan Tradisional</option>
                  <option value="modern">Masakan Modern</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Sub-Kategori Hidangan *
                </label>
                <input
                  type="text"
                  required
                  maxLength={RECIPE_LIMITS.SUBCATEGORY_MAX}
                  value={form.subCategory}
                  onChange={(e) => setForm((p) => ({ ...p, subCategory: e.target.value }))}
                  placeholder="Contoh: Masakan Utama, Sup & Kuah, Hidangan Penutup"
                  className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Asal Daerah / Gaya Kuliner *
                </label>
                <input
                  type="text"
                  required
                  maxLength={RECIPE_LIMITS.ORIGIN_MAX}
                  value={form.regionOrOrigin}
                  onChange={(e) => setForm((p) => ({ ...p, regionOrOrigin: e.target.value }))}
                  placeholder="Contoh: Jawa Timur, atau Fusion Asia"
                  className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Tingkat Kesulitan *
                </label>
                <select
                  value={form.difficulty}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      difficulty: e.target.value as 'Mudah' | 'Sedang' | 'Mahir',
                    }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                >
                  <option value="Mudah">Mudah</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Mahir">Mahir</option>
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:col-span-2">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Persiapan (mnt)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={600}
                    required
                    value={form.prepMinutes}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, prepMinutes: Number(e.target.value) || 1 }))
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Memasak (mnt)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    required
                    value={form.cookMinutes}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, cookMinutes: Number(e.target.value) || 1 }))
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Porsi
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={form.servings}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, servings: Number(e.target.value) || 1 }))
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Kalori (kkal)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    required
                    value={form.calories}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, calories: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:col-span-2 pt-2 border-t border-zinc-100">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Protein (g / porsi)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    step="0.5"
                    value={form.nutrition?.proteinGrams ?? 0}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        nutrition: {
                          proteinGrams: Number(e.target.value) || 0,
                          carbsGrams: p.nutrition?.carbsGrams ?? 0,
                          fatGrams: p.nutrition?.fatGrams ?? 0,
                          fiberGrams: p.nutrition?.fiberGrams ?? 0,
                        },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Karbohidrat (g / porsi)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    step="0.5"
                    value={form.nutrition?.carbsGrams ?? 0}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        nutrition: {
                          proteinGrams: p.nutrition?.proteinGrams ?? 0,
                          carbsGrams: Number(e.target.value) || 0,
                          fatGrams: p.nutrition?.fatGrams ?? 0,
                          fiberGrams: p.nutrition?.fiberGrams ?? 0,
                        },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Lemak (g / porsi)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    step="0.5"
                    value={form.nutrition?.fatGrams ?? 0}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        nutrition: {
                          proteinGrams: p.nutrition?.proteinGrams ?? 0,
                          carbsGrams: p.nutrition?.carbsGrams ?? 0,
                          fatGrams: Number(e.target.value) || 0,
                          fiberGrams: p.nutrition?.fiberGrams ?? 0,
                        },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Serat (g / porsi)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    step="0.5"
                    value={form.nutrition?.fiberGrams ?? 0}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        nutrition: {
                          proteinGrams: p.nutrition?.proteinGrams ?? 0,
                          carbsGrams: p.nutrition?.carbsGrams ?? 0,
                          fatGrams: p.nutrition?.fatGrams ?? 0,
                          fiberGrams: Number(e.target.value) || 0,
                        },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Image Uploader */}
            <div className="pt-6 border-t border-zinc-200 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-4">
                <div className="aspect-[4/3] w-full rounded-lg overflow-hidden border border-zinc-200 bg-zinc-100">
                  <RecipeImage
                    imageUrl={form.imageUrl}
                    illustrationKey={form.illustrationKey}
                    title={form.title || 'Pratinjau Resep'}
                    category={form.category}
                  />
                </div>
              </div>

              <div className="md:col-span-8 space-y-3">
                <label className="block text-xs font-medium text-zinc-700">
                  Foto Hidangan (Unggah File atau URL)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 rounded-lg cursor-pointer">
                    <ImagePlus className="w-4 h-4 text-emerald-700" />
                    <span>Pilih Foto dari Perangkat</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {form.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, imageUrl: '' }))}
                      className="text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      Hapus Foto
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={form.imageUrl.startsWith('data:') ? '' : form.imageUrl}
                  onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="Atau tempel tautan foto https://..."
                  className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
                <p className="text-xs text-zinc-500">
                  Foto yang diunggah otomatis dikompresi agar ringan dan langsung tersimpan di Firestore.
                </p>
              </div>
            </div>

            {/* Dynamic Ingredients */}
            <div className="pt-6 border-t border-zinc-200 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-bold text-zinc-900">Daftar Bahan</h2>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      ingredients: [...p.ingredients, { name: '', amount: 1, unit: 'sdm' }],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Bahan</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {form.ingredients.map((ing, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      value={ing.amount}
                      onChange={(e) =>
                        updateIngredient(idx, { amount: Number(e.target.value) || 0 })
                      }
                      aria-label="Jumlah bahan"
                      className="col-span-3 sm:col-span-2 px-2.5 py-2 text-sm border border-zinc-300 rounded-lg tabular-nums"
                    />
                    <input
                      type="text"
                      value={ing.unit}
                      onChange={(e) => updateIngredient(idx, { unit: e.target.value })}
                      placeholder="satuan"
                      maxLength={RECIPE_LIMITS.INGREDIENT_UNIT_MAX}
                      className="col-span-3 sm:col-span-2 px-2.5 py-2 text-sm border border-zinc-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={ing.name}
                      onChange={(e) => updateIngredient(idx, { name: e.target.value })}
                      placeholder="Nama bahan & keterangan"
                      maxLength={RECIPE_LIMITS.INGREDIENT_NAME_MAX}
                      className="col-span-5 sm:col-span-7 px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={form.ingredients.length <= 1}
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          ingredients: p.ingredients.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label="Hapus baris bahan"
                      className="col-span-1 h-9 inline-flex items-center justify-center text-zinc-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Dynamic Cooking Steps */}
            <div className="pt-6 border-t border-zinc-200 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-bold text-zinc-900">
                  Panduan Langkah Memasak Interaktif
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      steps: [
                        ...p.steps,
                        {
                          stepNumber: p.steps.length + 1,
                          title: '',
                          instruction: '',
                          durationMinutes: 5,
                          tip: '',
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Langkah</span>
                </button>
              </div>

              <div className="space-y-4">
                {form.steps.map((step, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-zinc-200 bg-zinc-50/60 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-800 tabular-nums">
                        Langkah {idx + 1}
                      </span>
                      <button
                        type="button"
                        disabled={form.steps.length <= 1}
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            steps: p.steps.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-xs text-zinc-500 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                      >
                        Hapus Langkah
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <input
                        type="text"
                        value={step.title}
                        onChange={(e) => updateStep(idx, { title: e.target.value })}
                        placeholder="Judul singkat langkah"
                        maxLength={RECIPE_LIMITS.STEP_TITLE_MAX}
                        className="sm:col-span-3 px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={600}
                          value={step.durationMinutes || 0}
                          onChange={(e) =>
                            updateStep(idx, {
                              durationMinutes: Number(e.target.value) || 0,
                            })
                          }
                          aria-label="Durasi timer langkah dalam menit"
                          className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg tabular-nums"
                        />
                        <span className="text-xs text-zinc-500 whitespace-nowrap">mnt</span>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={step.instruction}
                      onChange={(e) => updateStep(idx, { instruction: e.target.value })}
                      placeholder="Instruksi memasak yang jelas untuk pengguna..."
                      maxLength={RECIPE_LIMITS.STEP_INSTRUCTION_MAX}
                      className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                    />

                    <input
                      type="text"
                      value={step.tip || ''}
                      onChange={(e) => updateStep(idx, { tip: e.target.value })}
                      placeholder="Tips opsional untuk langkah ini"
                      maxLength={300}
                      className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Chef Notes & Publication Settings */}
            <div className="pt-6 border-t border-zinc-200 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Catatan Koki / Tips Penyajian
                </label>
                <textarea
                  rows={2}
                  maxLength={RECIPE_LIMITS.TIPS_MAX}
                  value={form.tips}
                  onChange={(e) => setForm((p) => ({ ...p, tips: e.target.value }))}
                  placeholder="Tips tambahan penyimpanan atau saran penyajian..."
                  className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-6">
                  <label className="inline-flex items-center gap-2 text-sm text-zinc-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.featured}
                      onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                      className="w-4 h-4 accent-emerald-700 rounded"
                    />
                    <span>Tampilkan di Resep Unggulan</span>
                  </label>

                  <select
                    aria-label="Status publikasi"
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        status: e.target.value as 'published' | 'draft',
                      }))
                    }
                    className="px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white"
                  >
                    <option value="published">Langsung Publikasikan</option>
                    <option value="draft">Simpan sebagai Draft</option>
                  </select>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRecipeId(null);
                      setActiveTab('recipes');
                    }}
                    className="px-4 py-2.5 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer"
                  >
                    {saving
                      ? 'Menyimpan...'
                      : editingRecipeId
                        ? 'Simpan Perubahan'
                        : 'Publikasikan Resep'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* TAB 3: KREASI RESEP AI */}
        {activeTab === 'ai' && (
          <AdminAiStudio
            onLoadToManualForm={(payload) => {
              setEditingRecipeId(null);
              setForm(payload);
              setStatusBanner({
                type: 'ok',
                text: 'Resep AI dimuat ke editor manual. Anda dapat menambahkan foto atau menyunting detail sebelum menyimpan.',
              });
              setActiveTab('upload');
            }}
            onPublishDirect={async (payload) => {
              await saveRecipe(payload);
              setStatusBanner({
                type: 'ok',
                text: 'Resep Kreasi AI berhasil diterbitkan ke katalog publik.',
              });
              setActiveTab('recipes');
            }}
          />
        )}

        {/* TAB 4: ADMIN ACCESS MANAGEMENT */}
        {activeTab === 'admins' && (
          <div className="space-y-6">
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-zinc-900">
                <ShieldCheck className="w-5 h-5 text-emerald-700" />
                <h2 className="font-serif text-lg font-bold">Tambah Akses Admin Baru</h2>
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Pengguna yang sudah mendaftar menggunakan Email &amp; Password dapat diberikan hak
                akses admin dengan memasukkan UID Firebase Auth serta alamat email mereka.
              </p>

              <form onSubmit={handleGrantAdmin} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="text"
                  required
                  value={newAdminUid}
                  onChange={(e) => setNewAdminUid(e.target.value)}
                  placeholder="Firebase Auth UID"
                  className="sm:col-span-5 px-3.5 py-2 text-sm font-mono border border-zinc-300 rounded-lg"
                />
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="Email akun admin"
                  className="sm:col-span-5 px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                >
                  Tambah
                </button>
              </form>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-zinc-200">
                <h3 className="text-sm font-semibold text-zinc-900">Daftar Admin Terdaftar</h3>
              </div>
              {adminsList.length === 0 ? (
                <div className="p-6 text-xs text-zinc-500">
                  Belum ada catatan tambahan di koleksi <span className="font-mono">admins</span>.
                  Email utama <span className="font-mono">{BOOTSTRAP_ADMIN_EMAIL}</span> aktif
                  otomatis saat terverifikasi.
                </div>
              ) : (
                <ul className="divide-y divide-zinc-200">
                  {adminsList.map((adm) => (
                    <li
                      key={adm.uid}
                      className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-900 truncate">{adm.email}</p>
                        <p className="text-xs font-mono text-zinc-500 truncate">{adm.uid}</p>
                      </div>
                      {adm.uid !== user.uid && (
                        <button
                          type="button"
                          onClick={async () => {
                            await revokeAdmin(adm.uid);
                            const updated = await listAdmins();
                            setAdminsList(updated);
                          }}
                          className="text-xs font-medium text-red-600 hover:underline shrink-0 cursor-pointer"
                        >
                          Cabut Akses
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
