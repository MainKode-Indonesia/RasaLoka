export type RecipeCategory = 'tradisional' | 'modern';
export type RecipeDifficulty = 'Mudah' | 'Sedang' | 'Mahir';
export type RecipeStatus = 'published' | 'draft';

export interface IngredientItem {
  name: string;
  amount: number;
  unit: string;
  note?: string;
}

export interface CookingStep {
  stepNumber: number;
  title: string;
  instruction: string;
  durationMinutes?: number;
  tip?: string;
}

export interface NutritionInfo {
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  fiberGrams: number;
  sugarGrams?: number;
  sodiumMg?: number;
}

export interface Recipe {
  id: string;
  title: string;
  slug: string;
  subtitle: string;
  category: RecipeCategory;
  subCategory: string;
  regionOrOrigin: string;
  difficulty: RecipeDifficulty;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  calories: number;
  nutrition?: NutritionInfo;
  imageUrl: string;
  illustrationKey?: string;
  ingredients: IngredientItem[];
  steps: CookingStep[];
  tips: string;
  status: RecipeStatus;
  featured: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isStarterPreview?: boolean;
}

export function resolveRecipeNutrition(recipe: Pick<Recipe, 'calories' | 'subCategory' | 'nutrition'>): Required<NutritionInfo> {
  if (recipe.nutrition) {
    return {
      proteinGrams: Math.max(0, Number(recipe.nutrition.proteinGrams) || 0),
      carbsGrams: Math.max(0, Number(recipe.nutrition.carbsGrams) || 0),
      fatGrams: Math.max(0, Number(recipe.nutrition.fatGrams) || 0),
      fiberGrams: Math.max(0, Number(recipe.nutrition.fiberGrams) || 0),
      sugarGrams: Math.max(0, Number(recipe.nutrition.sugarGrams ?? 4)),
      sodiumMg: Math.max(0, Number(recipe.nutrition.sodiumMg ?? 480)),
    };
  }
  const kcal = Math.max(120, recipe.calories || 380);
  const isDessert = recipe.subCategory.toLowerCase().includes('penutup');
  const proteinRatio = isDessert ? 0.1 : 0.24;
  const carbRatio = isDessert ? 0.52 : 0.44;
  const fatRatio = isDessert ? 0.38 : 0.32;

  return {
    proteinGrams: Math.round((kcal * proteinRatio) / 4),
    carbsGrams: Math.round((kcal * carbRatio) / 4),
    fatGrams: Math.round((kcal * fatRatio) / 9),
    fiberGrams: isDessert ? 2 : 5,
    sugarGrams: isDessert ? 24 : 6,
    sodiumMg: isDessert ? 140 : 540,
  };
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: 'user';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FavoriteRecipe {
  recipeId: string;
  userId: string;
  title: string;
  category: RecipeCategory;
  imageUrl: string;
  prepMinutes: number;
  cookMinutes: number;
  savedAt?: unknown;
}

export interface AdminRecord {
  uid: string;
  email: string;
  grantedAt?: unknown;
}

// Validation constants synced directly with firebase-blueprint.json & firestore.rules
export const RECIPE_LIMITS = {
  TITLE_MIN: 2,
  TITLE_MAX: 120,
  SLUG_MAX: 140,
  SUBTITLE_MIN: 2,
  SUBTITLE_MAX: 220,
  SUBCATEGORY_MAX: 60,
  ORIGIN_MAX: 80,
  IMAGE_MAX: 350000,
  TIPS_MAX: 600,
  INGREDIENT_NAME_MAX: 120,
  INGREDIENT_UNIT_MAX: 40,
  INGREDIENTS_MAX: 50,
  STEP_TITLE_MAX: 120,
  STEP_INSTRUCTION_MAX: 1000,
  STEPS_MAX: 30,
} as const;

export function slugifyRecipeTitle(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (base || 'resep-baru').slice(0, RECIPE_LIMITS.SLUG_MAX);
}

export function sanitizeId(input: string): string {
  return input
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 128);
}

export function formatAmount(amount: number): string {
  if (amount === 0) return '';
  const rounded = Math.round(amount * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(1).replace(/\.0$/, '');
}
