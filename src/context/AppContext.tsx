import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { STARTER_RECIPES } from '../data/starterRecipes';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  RECIPE_LIMITS,
  sanitizeId,
  slugifyRecipeTitle,
  type AdminRecord,
  type FavoriteRecipe,
  type Recipe,
  type UserProfile,
} from '../types/recipe';

export const BOOTSTRAP_ADMIN_EMAIL = 'mainkode4@gmail.com';

export interface RecipeFormPayload {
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
  nutrition?: Recipe['nutrition'];
  imageUrl: string;
  illustrationKey?: string;
  ingredients: Recipe['ingredients'];
  steps: Recipe['steps'];
  tips: string;
  status: 'published' | 'draft';
  featured: boolean;
}

interface AppContextValue {
  user: User | null;
  userProfile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  adminCheckReady: boolean;
  recipes: Recipe[];
  allRecipesAdmin: Recipe[];
  recipesLoading: boolean;
  usingStarterPreview: boolean;
  favorites: FavoriteRecipe[];
  favoriteIds: Set<string>;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  authModalInitialTab: 'login' | 'register';
  openAuthModal: (tab?: 'login' | 'register', pendingFavorite?: Recipe) => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (displayName: string, email: string, password: string) => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  toggleFavorite: (recipe: Recipe) => Promise<boolean>;
  refreshPublicRecipes: () => Promise<void>;
  refreshAdminRecipes: () => Promise<void>;
  saveRecipe: (payload: RecipeFormPayload, existingId?: string) => Promise<string>;
  deleteRecipeById: (recipeId: string) => Promise<void>;
  seedStarterRecipes: () => Promise<number>;
  listAdmins: () => Promise<AdminRecord[]>;
  grantAdmin: (uid: string, email: string) => Promise<void>;
  revokeAdmin: (uid: string) => Promise<void>;
  recheckAdminStatus: () => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi tidak sesuai. Silakan periksa kembali.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.';
    case 'auth/weak-password':
      return 'Kata sandi minimal harus terdiri dari 6 karakter.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan login. Silakan tunggu beberapa saat sebelum mencoba lagi.';
    case 'auth/operation-not-allowed':
      return 'Metode masuk Email & Password belum diaktifkan di Firebase Console. Aktifkan di Authentication > Sign-in method > Email/Password.';
    default:
      return error instanceof Error ? error.message : 'Terjadi kesalahan autentikasi.';
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckReady, setAdminCheckReady] = useState(false);

  const [recipes, setRecipes] = useState<Recipe[]>(STARTER_RECIPES);
  const [allRecipesAdmin, setAllRecipesAdmin] = useState<Recipe[]>([]);
  const [recipesLoading, setRecipesLoading] = useState(true);
  const [usingStarterPreview, setUsingStarterPreview] = useState(true);

  const [favorites, setFavorites] = useState<FavoriteRecipe[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalInitialTab, setAuthModalInitialTab] = useState<'login' | 'register'>('login');
  const [pendingFavoriteRecipe, setPendingFavoriteRecipe] = useState<Recipe | null>(null);

  const checkAdminAccess = useCallback(async (currentUser: User | null): Promise<boolean> => {
    if (!currentUser) {
      setIsAdmin(false);
      setAdminCheckReady(true);
      return false;
    }

    // Reload user token info so emailVerified stays current
    try {
      await currentUser.reload();
    } catch {
      // Ignore reload failures if offline
    }

    if (
      currentUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
      currentUser.emailVerified
    ) {
      setIsAdmin(true);
      setAdminCheckReady(true);
      return true;
    }

    try {
      const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
      const allowed = adminSnap.exists();
      setIsAdmin(allowed);
      setAdminCheckReady(true);
      return allowed;
    } catch {
      setIsAdmin(false);
      setAdminCheckReady(true);
      return false;
    }
  }, []);

  const refreshPublicRecipes = useCallback(async () => {
    setRecipesLoading(true);
    try {
      const q = query(
        collection(db, 'recipes'),
        where('status', '==', 'published'),
        limit(50),
      );
      const snap = await getDocs(q);
      if (snap.empty) {
        setRecipes(STARTER_RECIPES);
        setUsingStarterPreview(true);
      } else {
        const loaded: Recipe[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Recipe, 'id'>),
          isStarterPreview: false,
        }));
        loaded.sort((a, b) => Number(b.featured) - Number(a.featured) || a.title.localeCompare(b.title));
        setRecipes(loaded);
        setUsingStarterPreview(false);
      }
    } catch (error) {
      console.error('Gagal memuat resep publik:', error);
      // Graceful fallback to curated starter recipes if Firestore rules or connection aren't ready
      setRecipes(STARTER_RECIPES);
      setUsingStarterPreview(true);
    } finally {
      setRecipesLoading(false);
    }
  }, []);

  const refreshAdminRecipes = useCallback(async () => {
    try {
      const q = query(collection(db, 'recipes'), orderBy('updatedAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      const loaded: Recipe[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Recipe, 'id'>),
      }));
      setAllRecipesAdmin(loaded);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'recipes');
    }
  }, []);

  const loadFavorites = useCallback(async (uid: string) => {
    const path = `users/${uid}/favorites`;
    try {
      const q = query(collection(db, path), limit(100));
      const snap = await getDocs(q);
      const loaded = snap.docs.map((d) => d.data() as FavoriteRecipe);
      setFavorites(loaded);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }, []);

  const loadUserProfile = useCallback(async (currentUser: User) => {
    const path = `users/${currentUser.uid}`;
    try {
      const snap = await getDoc(doc(db, 'users', currentUser.uid));
      if (snap.exists()) {
        setUserProfile(snap.data() as UserProfile);
      } else {
        setUserProfile({
          uid: currentUser.uid,
          displayName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Pengguna',
          email: currentUser.email || '',
          role: 'user',
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }, []);

  useEffect(() => {
    void refreshPublicRecipes();
  }, [refreshPublicRecipes]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAdminCheckReady(false);

      if (nextUser) {
        void checkAdminAccess(nextUser);
        void loadUserProfile(nextUser);
        void loadFavorites(nextUser.uid);
      } else {
        setUserProfile(null);
        setFavorites([]);
        setIsAdmin(false);
        setAdminCheckReady(true);
      }
    });

    return unsubscribe;
  }, [checkAdminAccess, loadFavorites, loadUserProfile]);

  const toggleFavorite = useCallback(
    async (recipe: Recipe): Promise<boolean> => {
      if (!user) {
        setPendingFavoriteRecipe(recipe);
        setAuthModalInitialTab('login');
        setAuthModalOpen(true);
        return false;
      }

      const favPath = `users/${user.uid}/favorites`;
      const favRef = doc(db, favPath, recipe.id);
      const alreadySaved = favorites.some((f) => f.recipeId === recipe.id);

      try {
        if (alreadySaved) {
          await deleteDoc(favRef);
          setFavorites((prev) => prev.filter((f) => f.recipeId !== recipe.id));
          return false;
        } else {
          const payload: FavoriteRecipe = {
            recipeId: recipe.id,
            userId: user.uid,
            title: recipe.title.slice(0, RECIPE_LIMITS.TITLE_MAX),
            category: recipe.category,
            imageUrl: (recipe.imageUrl || '').slice(0, RECIPE_LIMITS.IMAGE_MAX),
            prepMinutes: Math.max(1, Math.min(600, Math.round(recipe.prepMinutes))),
            cookMinutes: Math.max(1, Math.min(1440, Math.round(recipe.cookMinutes))),
            savedAt: serverTimestamp(),
          };
          await setDoc(favRef, payload);
          setFavorites((prev) => [...prev, { ...payload, savedAt: new Date() }]);
          return true;
        }
      } catch (error) {
        handleFirestoreError(
          error,
          alreadySaved ? OperationType.DELETE : OperationType.CREATE,
          `${favPath}/${recipe.id}`,
        );
      }
    },
    [favorites, user],
  );

  // Fulfill pending favorite after email/password login
  useEffect(() => {
    if (user && pendingFavoriteRecipe) {
      const target = pendingFavoriteRecipe;
      setPendingFavoriteRecipe(null);
      if (!favorites.some((f) => f.recipeId === target.id)) {
        void toggleFavorite(target);
      }
    }
  }, [favorites, pendingFavoriteRecipe, toggleFavorite, user]);

  const openAuthModal = useCallback(
    (tab: 'login' | 'register' = 'login', pendingFavorite?: Recipe) => {
      if (pendingFavorite) {
        setPendingFavoriteRecipe(pendingFavorite);
      }
      setAuthModalInitialTab(tab);
      setAuthModalOpen(true);
    },
    [],
  );

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    // Ensure user profile doc exists in rasaloka-resep-db
    const profileRef = doc(db, 'users', cred.user.uid);
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      const cleanName = (
        cred.user.displayName ||
        cred.user.email?.split('@')[0] ||
        'Pengguna'
      ).slice(0, 80);
      await setDoc(profileRef, {
        uid: cred.user.uid,
        displayName: cleanName,
        email: (cred.user.email || email.trim()).slice(0, 150),
        role: 'user',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }, []);

  const registerWithEmail = useCallback(
    async (displayName: string, email: string, password: string) => {
      const trimmedName = displayName.trim().slice(0, 80) || 'Pengguna RasaLoka';
      const trimmedEmail = email.trim().slice(0, 150);
      const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      await updateProfile(cred.user, { displayName: trimmedName });
      const profileRef = doc(db, 'users', cred.user.uid);
      try {
        await setDoc(profileRef, {
          uid: cred.user.uid,
          displayName: trimmedName,
          email: trimmedEmail,
          role: 'user',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${cred.user.uid}`);
      }
    },
    [],
  );

  const sendResetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const updateDisplayName = useCallback(async (displayName: string) => {
    if (!auth.currentUser) return;
    const cleanName = displayName.trim().slice(0, 80);
    if (!cleanName) return;
    await updateProfile(auth.currentUser, { displayName: cleanName });
    const path = `users/${auth.currentUser.uid}`;
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        displayName: cleanName,
        email: (auth.currentUser.email || '').slice(0, 150),
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) => (prev ? { ...prev, displayName: cleanName } : prev));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const saveRecipe = useCallback(
    async (payload: RecipeFormPayload, existingId?: string): Promise<string> => {
      if (!auth.currentUser) {
        throw new Error('Silakan masuk sebagai admin terlebih dahulu.');
      }

      const cleanTitle = payload.title.trim().slice(0, RECIPE_LIMITS.TITLE_MAX);
      const slug = slugifyRecipeTitle(cleanTitle);
      const recipeId = existingId ? sanitizeId(existingId) : sanitizeId(`${slug}-${Date.now().toString(36)}`);

      const sanitizedIngredients = payload.ingredients
        .filter((ing) => ing.name.trim().length > 0)
        .slice(0, RECIPE_LIMITS.INGREDIENTS_MAX)
        .map((ing) => ({
          name: ing.name.trim().slice(0, RECIPE_LIMITS.INGREDIENT_NAME_MAX),
          amount: Math.max(0, Number(ing.amount) || 0),
          unit: (ing.unit || '').trim().slice(0, RECIPE_LIMITS.INGREDIENT_UNIT_MAX),
          ...(ing.note?.trim() ? { note: ing.note.trim().slice(0, 120) } : {}),
        }));

      const sanitizedSteps = payload.steps
        .filter((st) => st.title.trim().length > 0 && st.instruction.trim().length > 0)
        .slice(0, RECIPE_LIMITS.STEPS_MAX)
        .map((st, index) => ({
          stepNumber: index + 1,
          title: st.title.trim().slice(0, RECIPE_LIMITS.STEP_TITLE_MAX),
          instruction: st.instruction.trim().slice(0, RECIPE_LIMITS.STEP_INSTRUCTION_MAX),
          ...(st.durationMinutes && st.durationMinutes > 0
            ? { durationMinutes: Math.min(600, Math.round(st.durationMinutes)) }
            : {}),
          ...(st.tip?.trim() ? { tip: st.tip.trim().slice(0, 300) } : {}),
        }));

      const docBody: Record<string, unknown> = {
        title: cleanTitle,
        slug,
        subtitle: payload.subtitle.trim().slice(0, RECIPE_LIMITS.SUBTITLE_MAX),
        category: payload.category,
        subCategory: payload.subCategory.trim().slice(0, RECIPE_LIMITS.SUBCATEGORY_MAX),
        regionOrOrigin: payload.regionOrOrigin.trim().slice(0, RECIPE_LIMITS.ORIGIN_MAX),
        difficulty: payload.difficulty,
        prepMinutes: Math.max(1, Math.min(600, Math.round(payload.prepMinutes))),
        cookMinutes: Math.max(1, Math.min(1440, Math.round(payload.cookMinutes))),
        servings: Math.max(1, Math.min(50, Math.round(payload.servings))),
        calories: Math.max(0, Math.min(5000, Math.round(payload.calories))),
        ...(payload.nutrition
          ? {
              nutrition: {
                proteinGrams: Math.max(0, Math.min(500, Number(payload.nutrition.proteinGrams) || 0)),
                carbsGrams: Math.max(0, Math.min(1000, Number(payload.nutrition.carbsGrams) || 0)),
                fatGrams: Math.max(0, Math.min(500, Number(payload.nutrition.fatGrams) || 0)),
                fiberGrams: Math.max(0, Math.min(200, Number(payload.nutrition.fiberGrams) || 0)),
                ...(payload.nutrition.sugarGrams !== undefined
                  ? {
                      sugarGrams: Math.max(
                        0,
                        Math.min(500, Number(payload.nutrition.sugarGrams) || 0),
                      ),
                    }
                  : {}),
                ...(payload.nutrition.sodiumMg !== undefined
                  ? {
                      sodiumMg: Math.max(
                        0,
                        Math.min(10000, Number(payload.nutrition.sodiumMg) || 0),
                      ),
                    }
                  : {}),
              },
            }
          : {}),
        imageUrl: (payload.imageUrl || '').slice(0, RECIPE_LIMITS.IMAGE_MAX),
        illustrationKey: (payload.illustrationKey || 'default').slice(0, 40),
        ingredients: sanitizedIngredients,
        steps: sanitizedSteps,
        tips: payload.tips.trim().slice(0, RECIPE_LIMITS.TIPS_MAX),
        status: payload.status,
        featured: Boolean(payload.featured),
        updatedAt: serverTimestamp(),
      };

      const targetRef = doc(db, 'recipes', recipeId);
      try {
        if (existingId) {
          await updateDoc(targetRef, docBody);
        } else {
          await setDoc(targetRef, {
            ...docBody,
            createdBy: auth.currentUser.uid,
            createdAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          `recipes/${recipeId}`,
        );
      }

      await Promise.all([refreshPublicRecipes(), refreshAdminRecipes()]);
      return recipeId;
    },
    [refreshAdminRecipes, refreshPublicRecipes],
  );

  const deleteRecipeById = useCallback(
    async (recipeId: string) => {
      try {
        await deleteDoc(doc(db, 'recipes', recipeId));
        await Promise.all([refreshPublicRecipes(), refreshAdminRecipes()]);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `recipes/${recipeId}`);
      }
    },
    [refreshAdminRecipes, refreshPublicRecipes],
  );

  const seedStarterRecipes = useCallback(async (): Promise<number> => {
    if (!auth.currentUser) {
      throw new Error('Admin harus masuk terlebih dahulu.');
    }
    const batch = writeBatch(db);
    let count = 0;

    for (const item of STARTER_RECIPES) {
      const ref = doc(db, 'recipes', item.id);
      const existingSnap = await getDoc(ref);
      if (!existingSnap.exists()) {
        batch.set(ref, {
          title: item.title,
          slug: item.slug,
          subtitle: item.subtitle,
          category: item.category,
          subCategory: item.subCategory,
          regionOrOrigin: item.regionOrOrigin,
          difficulty: item.difficulty,
          prepMinutes: item.prepMinutes,
          cookMinutes: item.cookMinutes,
          servings: item.servings,
          calories: item.calories,
          imageUrl: item.imageUrl,
          illustrationKey: item.illustrationKey || 'default',
          ingredients: item.ingredients,
          steps: item.steps,
          tips: item.tips,
          status: 'published',
          featured: item.featured,
          createdBy: auth.currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        count += 1;
      }
    }

    if (count > 0) {
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'recipes');
      }
    }

    await Promise.all([refreshPublicRecipes(), refreshAdminRecipes()]);
    return count;
  }, [refreshAdminRecipes, refreshPublicRecipes]);

  const listAdmins = useCallback(async (): Promise<AdminRecord[]> => {
    try {
      const q = query(collection(db, 'admins'), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as AdminRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admins');
    }
  }, []);

  const grantAdmin = useCallback(async (uid: string, email: string) => {
    const cleanUid = sanitizeId(uid.trim());
    const cleanEmail = email.trim().slice(0, 150);
    try {
      await setDoc(doc(db, 'admins', cleanUid), {
        uid: cleanUid,
        email: cleanEmail,
        grantedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `admins/${cleanUid}`);
    }
  }, []);

  const revokeAdmin = useCallback(async (uid: string) => {
    const cleanUid = sanitizeId(uid.trim());
    try {
      await deleteDoc(doc(db, 'admins', cleanUid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `admins/${cleanUid}`);
    }
  }, []);

  const recheckAdminStatus = useCallback(async () => {
    return checkAdminAccess(auth.currentUser);
  }, [checkAdminAccess]);

  const favoriteIds = React.useMemo(
    () => new Set(favorites.map((f) => f.recipeId)),
    [favorites],
  );

  return (
    <AppContext.Provider
      value={{
        user,
        userProfile,
        authReady,
        isAdmin,
        adminCheckReady,
        recipes,
        allRecipesAdmin,
        recipesLoading,
        usingStarterPreview,
        favorites,
        favoriteIds,
        authModalOpen,
        setAuthModalOpen,
        authModalInitialTab,
        openAuthModal,
        loginWithEmail,
        registerWithEmail,
        sendResetPassword,
        resendVerification,
        updateDisplayName,
        logout,
        toggleFavorite,
        refreshPublicRecipes,
        refreshAdminRecipes,
        saveRecipe,
        deleteRecipeById,
        seedStarterRecipes,
        listAdmins,
        grantAdmin,
        revokeAdmin,
        recheckAdminStatus,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp harus digunakan di dalam AppProvider.');
  }
  return ctx;
}
