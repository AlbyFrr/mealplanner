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
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { MealLog, Recipe, UserProfile } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

const LOCAL_PROFILE_KEY = 'krave_local_profile_v1';
const LOCAL_RECIPES_KEY = 'krave_local_recipes_v1';
const LOCAL_LOGS_KEY = 'krave_local_logs_v1';

export function createClientId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getDefaultProfile(userId: string, displayName = 'Campus Chef'): UserProfile {
  const now = new Date().toISOString();
  return {
    userId,
    displayName: displayName.slice(0, 80) || 'Campus Chef',
    dietaryTags: ['High-Protein', 'Budget Under $5'],
    allergies: '',
    dailyCalorieGoal: 2200,
    dailyProteinGoal: 130,
    dailyCarbGoal: 240,
    dailyFatGoal: 70,
    weeklyBudgetGoal: 65,
    uploadCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function loadUserData(
  uid: string | null,
  displayName?: string
): Promise<{ profile: UserProfile; recipes: Recipe[]; mealLogs: MealLog[] }> {
  if (!uid) {
    const rawProfile = localStorage.getItem(LOCAL_PROFILE_KEY);
    const rawRecipes = localStorage.getItem(LOCAL_RECIPES_KEY);
    const rawLogs = localStorage.getItem(LOCAL_LOGS_KEY);
    const profile: UserProfile = rawProfile
      ? JSON.parse(rawProfile)
      : getDefaultProfile('guest', 'Campus Chef');
    const recipes: Recipe[] = rawRecipes ? JSON.parse(rawRecipes) : [];
    const mealLogs: MealLog[] = rawLogs ? JSON.parse(rawLogs) : [];
    return { profile, recipes, mealLogs };
  }

  // Load or initialize profile in Firestore
  let profile = getDefaultProfile(uid, displayName || 'Campus Chef');
  const userPath = `users/${uid}`;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      const d = userSnap.data();
      profile = {
        userId: String(d.userId || uid),
        displayName: String(d.displayName || displayName || 'Campus Chef'),
        dietaryTags: Array.isArray(d.dietaryTags) ? d.dietaryTags.map(String) : [],
        allergies: String(d.allergies || ''),
        dailyCalorieGoal: Math.round(Number(d.dailyCalorieGoal) || 2200),
        dailyProteinGoal: Math.round(Number(d.dailyProteinGoal) || 130),
        dailyCarbGoal: Math.round(Number(d.dailyCarbGoal) || 240),
        dailyFatGoal: Math.round(Number(d.dailyFatGoal) || 70),
        weeklyBudgetGoal: Number(d.weeklyBudgetGoal) || 65,
        uploadCount: Math.round(Number(d.uploadCount) || 0),
        createdAt: tsToIso(d.createdAt),
        updatedAt: tsToIso(d.updatedAt),
      };
    } else {
      await setDoc(doc(db, 'users', uid), {
        userId: uid,
        displayName: profile.displayName,
        dietaryTags: profile.dietaryTags,
        allergies: profile.allergies,
        dailyCalorieGoal: Math.round(profile.dailyCalorieGoal),
        dailyProteinGoal: Math.round(profile.dailyProteinGoal),
        dailyCarbGoal: Math.round(profile.dailyCarbGoal),
        dailyFatGoal: Math.round(profile.dailyFatGoal),
        weeklyBudgetGoal: Number(profile.weeklyBudgetGoal),
        uploadCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  let recipes: Recipe[] = [];
  const recipesPath = 'recipes';
  try {
    const q = query(
      collection(db, recipesPath),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    recipes = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        userId: String(d.userId),
        title: String(d.title || ''),
        subtitle: String(d.subtitle || ''),
        mealType: (d.mealType as Recipe['mealType']) || 'lunch',
        source: (d.source as Recipe['source']) || 'upload',
        prepMinutes: Math.round(Number(d.prepMinutes) || 15),
        servings: Math.round(Number(d.servings) || 1),
        estimatedCost: Number(d.estimatedCost) || 0,
        calories: Math.round(Number(d.calories) || 0),
        protein: Number(d.protein) || 0,
        carbs: Number(d.carbs) || 0,
        fat: Number(d.fat) || 0,
        fiber: Number(d.fiber) || 0,
        ingredients: Array.isArray(d.ingredients) ? d.ingredients : [],
        ingredientNames: Array.isArray(d.ingredientNames) ? d.ingredientNames.map(String) : [],
        steps: Array.isArray(d.steps) ? d.steps : [],
        dietaryTags: Array.isArray(d.dietaryTags) ? d.dietaryTags.map(String) : [],
        imageThumb: String(d.imageThumb || ''),
        isSavedToCookbook: Boolean(d.isSavedToCookbook),
        createdAt: tsToIso(d.createdAt),
        updatedAt: tsToIso(d.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, recipesPath);
  }

  let mealLogs: MealLog[] = [];
  const logsPath = 'mealLogs';
  try {
    const q = query(
      collection(db, logsPath),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    mealLogs = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        userId: String(d.userId),
        dateKey: String(d.dateKey),
        mealSlot: (d.mealSlot as MealLog['mealSlot']) || 'lunch',
        recipeId: String(d.recipeId || ''),
        title: String(d.title || ''),
        servings: Number(d.servings) || 1,
        calories: Math.round(Number(d.calories) || 0),
        protein: Number(d.protein) || 0,
        carbs: Number(d.carbs) || 0,
        fat: Number(d.fat) || 0,
        estimatedCost: Number(d.estimatedCost) || 0,
        createdAt: tsToIso(d.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, logsPath);
  }

  return { profile, recipes, mealLogs };
}

export async function saveProfilePreferences(
  uid: string | null,
  profile: UserProfile
): Promise<UserProfile> {
  const clean: UserProfile = {
    ...profile,
    displayName: profile.displayName.trim().slice(0, 80) || 'Campus Chef',
    dietaryTags: profile.dietaryTags.slice(0, 12),
    allergies: profile.allergies.slice(0, 200),
    dailyCalorieGoal: Math.max(500, Math.min(8000, Math.round(profile.dailyCalorieGoal))),
    dailyProteinGoal: Math.max(10, Math.min(500, Math.round(profile.dailyProteinGoal))),
    dailyCarbGoal: Math.max(10, Math.min(800, Math.round(profile.dailyCarbGoal))),
    dailyFatGoal: Math.max(10, Math.min(300, Math.round(profile.dailyFatGoal))),
    weeklyBudgetGoal: Math.max(5, Math.min(1000, Number(profile.weeklyBudgetGoal))),
    updatedAt: new Date().toISOString(),
  };

  if (!uid) {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(clean));
    return clean;
  }

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clean.displayName,
      dietaryTags: clean.dietaryTags,
      allergies: clean.allergies,
      dailyCalorieGoal: clean.dailyCalorieGoal,
      dailyProteinGoal: clean.dailyProteinGoal,
      dailyCarbGoal: clean.dailyCarbGoal,
      dailyFatGoal: clean.dailyFatGoal,
      weeklyBudgetGoal: clean.weeklyBudgetGoal,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return clean;
}

export async function incrementUploadCount(
  uid: string | null,
  currentCount: number,
  profile: UserProfile
): Promise<number> {
  const nextCount = Math.min(10000, Math.round(currentCount) + 1);
  if (!uid) {
    const updated = { ...profile, uploadCount: nextCount, updatedAt: new Date().toISOString() };
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(updated));
    return nextCount;
  }

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      uploadCount: nextCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return nextCount;
}

export async function persistRecipe(
  uid: string | null,
  recipe: Recipe,
  existingLocalRecipes: Recipe[]
): Promise<Recipe> {
  const sanitized: Recipe = {
    ...recipe,
    id: recipe.id.replace(/[^a-zA-Z0-9_-]/g, ''),
    userId: uid || 'guest',
    title: recipe.title.slice(0, 120),
    subtitle: recipe.subtitle.slice(0, 240),
    prepMinutes: Math.max(1, Math.min(360, Math.round(recipe.prepMinutes))),
    servings: Math.max(1, Math.min(20, Math.round(recipe.servings))),
    estimatedCost: Math.max(0, Math.min(500, Number(recipe.estimatedCost.toFixed(2)))),
    calories: Math.max(0, Math.min(5000, Math.round(recipe.calories))),
    protein: Math.max(0, Math.min(400, Number(recipe.protein.toFixed(1)))),
    carbs: Math.max(0, Math.min(600, Number(recipe.carbs.toFixed(1)))),
    fat: Math.max(0, Math.min(300, Number(recipe.fat.toFixed(1)))),
    fiber: Math.max(0, Math.min(150, Number(recipe.fiber.toFixed(1)))),
    ingredients: recipe.ingredients.slice(0, 30),
    ingredientNames: recipe.ingredientNames.slice(0, 30),
    steps: recipe.steps.slice(0, 8),
    dietaryTags: recipe.dietaryTags.slice(0, 12),
    imageThumb: recipe.imageThumb.slice(0, 148000),
  };

  if (!uid) {
    const next = [sanitized, ...existingLocalRecipes.filter((r) => r.id !== sanitized.id)];
    localStorage.setItem(LOCAL_RECIPES_KEY, JSON.stringify(next));
    return sanitized;
  }

  const path = `recipes/${sanitized.id}`;
  try {
    await setDoc(doc(db, 'recipes', sanitized.id), {
      id: sanitized.id,
      userId: sanitized.userId,
      title: sanitized.title,
      subtitle: sanitized.subtitle,
      mealType: sanitized.mealType,
      source: sanitized.source,
      prepMinutes: sanitized.prepMinutes,
      servings: sanitized.servings,
      estimatedCost: sanitized.estimatedCost,
      calories: sanitized.calories,
      protein: sanitized.protein,
      carbs: sanitized.carbs,
      fat: sanitized.fat,
      fiber: sanitized.fiber,
      ingredients: sanitized.ingredients,
      ingredientNames: sanitized.ingredientNames,
      steps: sanitized.steps,
      dietaryTags: sanitized.dietaryTags,
      imageThumb: sanitized.imageThumb,
      isSavedToCookbook: sanitized.isSavedToCookbook,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return sanitized;
}

export async function toggleRecipeCookbookSaved(
  uid: string | null,
  recipe: Recipe,
  isSavedToCookbook: boolean,
  existingLocalRecipes: Recipe[]
): Promise<void> {
  if (!uid) {
    const next = existingLocalRecipes.map((r) =>
      r.id === recipe.id ? { ...r, isSavedToCookbook, updatedAt: new Date().toISOString() } : r
    );
    localStorage.setItem(LOCAL_RECIPES_KEY, JSON.stringify(next));
    return;
  }

  const path = `recipes/${recipe.id}`;
  try {
    await updateDoc(doc(db, 'recipes', recipe.id), {
      isSavedToCookbook,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeRecipe(
  uid: string | null,
  recipeId: string,
  existingLocalRecipes: Recipe[]
): Promise<void> {
  if (!uid) {
    const next = existingLocalRecipes.filter((r) => r.id !== recipeId);
    localStorage.setItem(LOCAL_RECIPES_KEY, JSON.stringify(next));
    return;
  }

  const path = `recipes/${recipeId}`;
  try {
    await deleteDoc(doc(db, 'recipes', recipeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function persistMealLog(
  uid: string | null,
  log: MealLog,
  existingLocalLogs: MealLog[]
): Promise<MealLog> {
  const sanitized: MealLog = {
    ...log,
    id: log.id.replace(/[^a-zA-Z0-9_-]/g, ''),
    userId: uid || 'guest',
    title: log.title.slice(0, 120),
    servings: Math.max(0.25, Math.min(10, Number(log.servings))),
    calories: Math.max(0, Math.min(5000, Math.round(log.calories))),
    protein: Math.max(0, Math.min(400, Number(log.protein.toFixed(1)))),
    carbs: Math.max(0, Math.min(600, Number(log.carbs.toFixed(1)))),
    fat: Math.max(0, Math.min(300, Number(log.fat.toFixed(1)))),
    estimatedCost: Math.max(0, Math.min(500, Number(log.estimatedCost.toFixed(2)))),
  };

  if (!uid) {
    const next = [sanitized, ...existingLocalLogs];
    localStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify(next));
    return sanitized;
  }

  const path = `mealLogs/${sanitized.id}`;
  try {
    await setDoc(doc(db, 'mealLogs', sanitized.id), {
      id: sanitized.id,
      userId: sanitized.userId,
      dateKey: sanitized.dateKey,
      mealSlot: sanitized.mealSlot,
      recipeId: sanitized.recipeId,
      title: sanitized.title,
      servings: sanitized.servings,
      calories: sanitized.calories,
      protein: sanitized.protein,
      carbs: sanitized.carbs,
      fat: sanitized.fat,
      estimatedCost: sanitized.estimatedCost,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return sanitized;
}

export async function removeMealLog(
  uid: string | null,
  logId: string,
  existingLocalLogs: MealLog[]
): Promise<void> {
  if (!uid) {
    const next = existingLocalLogs.filter((l) => l.id !== logId);
    localStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify(next));
    return;
  }

  const path = `mealLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'mealLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function compressImageForAnalysis(
  dataUrl: string
): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 768;
      let width = img.width;
      let height = img.height;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl, mimeType: 'image/jpeg' });
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const compressed = canvas.toDataURL('image/jpeg', 0.78);
      resolve({ dataUrl: compressed, mimeType: 'image/jpeg' });
    };
    img.onerror = () => resolve({ dataUrl, mimeType: 'image/jpeg' });
    img.src = dataUrl;
  });
}

export async function compressImageToThumbnail(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 420;
      let width = img.width;
      let height = img.height;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      let compressed = canvas.toDataURL('image/jpeg', 0.68);
      if (compressed.length > 140000) {
        compressed = canvas.toDataURL('image/jpeg', 0.45);
      }
      resolve(compressed.length <= 145000 ? compressed : '');
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

export async function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read uploaded image file.'));
    reader.readAsDataURL(file);
  });
}

export async function fetchAssetAsDataUrl(assetUrl: string): Promise<{ dataUrl: string; mimeType: string }> {
  const res = await fetch(assetUrl);
  const blob = await res.blob();
  const mimeType = blob.type || 'image/jpeg';
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read sample image.'));
    reader.readAsDataURL(blob);
  });
  return { dataUrl, mimeType };
}
