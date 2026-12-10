import React, { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, Heart, LogOut, Mail, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { mapFirebaseAuthError, useApp } from '../context/AppContext';

export const AuthModal: React.FC = () => {
  const {
    user,
    userProfile,
    favorites,
    authModalOpen,
    setAuthModalOpen,
    authModalInitialTab,
    loginWithEmail,
    registerWithEmail,
    sendResetPassword,
    resendVerification,
    updateDisplayName,
    logout,
  } = useApp();

  const navigate = useNavigate();
  const [tab, setTab] = useState<'login' | 'register' | 'reset'>(authModalInitialTab);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [editName, setEditName] = useState('');

  useEffect(() => {
    setTab(authModalInitialTab);
    setErrorMsg('');
    setSuccessMsg('');
  }, [authModalInitialTab, authModalOpen]);

  useEffect(() => {
    if (userProfile?.displayName) {
      setEditName(userProfile.displayName);
    } else if (user?.displayName) {
      setEditName(user.displayName);
    }
  }, [userProfile, user]);

  if (!authModalOpen) return null;

  const handleClose = () => {
    setAuthModalOpen(false);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (tab === 'login') {
        await loginWithEmail(email, password);
        setAuthModalOpen(false);
      } else if (tab === 'register') {
        if (displayName.trim().length < 2) {
          setErrorMsg('Nama lengkap minimal 2 karakter.');
          setLoading(false);
          return;
        }
        await registerWithEmail(displayName, email, password);
        setAuthModalOpen(false);
      } else {
        await sendResetPassword(email);
        setSuccessMsg('Tautan atur ulang kata sandi telah dikirim ke email Anda.');
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await updateDisplayName(editName);
      setSuccessMsg('Nama profil berhasil diperbarui.');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSendVerify = async () => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await resendVerification();
      setSuccessMsg('Email verifikasi terkirim. Periksa kotak masuk atau folder spam.');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <h2 id="auth-modal-title" className="font-serif text-xl font-semibold text-zinc-900">
            {user ? 'Akun Pengguna' : 'Masuk ke RasaLoka'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup jendela akun"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {user ? (
            <div className="space-y-6">
              <div className="pb-4 border-b border-zinc-100 space-y-1">
                <p className="text-xs font-medium text-zinc-500">Email Terdaftar</p>
                <p className="text-sm font-medium text-zinc-900">{user.email}</p>
                <p className="text-xs text-zinc-500 pt-1">
                  Status verifikasi:{' '}
                  <span className={user.emailVerified ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                    {user.emailVerified ? 'Terverifikasi' : 'Belum terverifikasi'}
                  </span>
                </p>
              </div>

              {!user.emailVerified && (
                <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
                  <div className="text-xs text-amber-900">
                    Verifikasi email Anda untuk keamanan akun.
                  </div>
                  <button
                    type="button"
                    onClick={handleSendVerify}
                    disabled={loading}
                    className="px-3 py-1.5 text-xs font-medium bg-amber-700 text-white rounded-md hover:bg-amber-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Kirim Link
                  </button>
                </div>
              )}

              <form onSubmit={handleSaveName} className="space-y-3">
                <label className="block text-xs font-medium text-zinc-700">
                  Nama Tampilan
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={80}
                    required
                    className="flex-1 px-3.5 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Simpan
                  </button>
                </div>
              </form>

              {errorMsg && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              )}
              {successMsg && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    navigate('/?kategori=favorit');
                  }}
                  className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  <Heart className="w-4 h-4" />
                  <span className="tabular-nums">Lihat Favorit ({favorites.length})</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    handleClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Segmented Tabs */}
              <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    tab === 'login' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    tab === 'register' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Daftar Baru
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('reset');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    tab === 'reset' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Lupa Sandi
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {tab === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Contoh: Sari Rahmawati"
                      maxLength={80}
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Alamat Email
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                    <Mail className="w-4 h-4 text-zinc-400 absolute right-3.5 top-3 pointer-events-none" />
                  </div>
                </div>

                {tab !== 'reset' && (
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full px-3.5 py-2.5 pr-10 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                        className="absolute right-2 top-1.5 w-8 h-8 inline-flex items-center justify-center text-zinc-500 hover:text-zinc-800 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                    {errorMsg}
                  </p>
                )}
                {successMsg && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                    {successMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {loading
                    ? 'Memproses...'
                    : tab === 'login'
                      ? 'Masuk dengan Email'
                      : tab === 'register'
                        ? 'Buat Akun & Simpan Favorit'
                        : 'Kirim Tautan Reset Sandi'}
                </button>
              </form>

              <p className="text-xs text-zinc-500 leading-relaxed">
                Akun digunakan untuk menyimpan daftar resep favorit Anda di database pribadi.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
