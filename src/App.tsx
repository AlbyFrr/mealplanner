import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { LogIn, LogOut } from 'lucide-react';
import {
  auth,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  createClientId,
  getDefaultProfile,
  incrementUploadCount,
  loadUserData,
  persistMealLog,
  persistRecipe,
  removeMealLog,
  removeRecipe,
  saveProfilePreferences,
  toggleRecipeCookbookSaved,
} from './lib/storage';
import type { MealLog, MealType, Recipe, SuggestedRecipe, UserProfile } from './types';
import { FoodScannerView } from './components/FoodScannerView';
import { CookbookView } from './components/CookbookView';
import { WeeklyTrackerView } from './components/WeeklyTrackerView';
import { DiscoverView } from './components/DiscoverView';
import { ProgressChartsView } from './components/ProgressChartsView';
import { RecipeDetailModal } from './components/RecipeDetailModal';

type TabKey = 'scan' | 'cookbook' | 'tracker' | 'discover' | 'progress';

const NAV_TABS: { key: TabKey; label: string }[] = [
  { key: 'scan', label: 'Scan Food' },
  { key: 'cookbook', label: 'Cookbook' },
  { key: 'tracker', label: 'Weekly Log' },
  { key: 'discover', label: 'Discover' },
  { key: 'progress', label: 'Progress' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('scan');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');

  const [profile, setProfile] = useState<UserProfile>(() => getDefaultProfile('guest'));
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [modalRecipe, setModalRecipe] = useState<
    ((Recipe | SuggestedRecipe) & { id?: string; isSavedToCookbook?: boolean; imageThumb?: string }) | null
  >(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      setLoadingData(true);
      try {
        const data = await loadUserData(
          firebaseUser?.uid || null,
          firebaseUser?.displayName || undefined
        );
        setProfile(data.profile);
        setRecipes(data.recipes);
        setMealLogs(data.mealLogs);
      } catch (err) {
        console.error('Failed loading Krave user data:', err);
      } finally {
        setLoadingData(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid || null;

  const handleAuthAction = async () => {
    setAuthError('');
    try {
      if (user) {
        await signOutUser();
      } else {
        await signInWithGoogle();
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in could not complete.');
    }
  };

  const handleRecipeAnalyzed = async (newRecipe: Recipe) => {
    const saved = await persistRecipe(uid, newRecipe, recipes);
    setRecipes((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
    const nextUploadCount = await incrementUploadCount(uid, profile.uploadCount, profile);
    setProfile((prev) => ({ ...prev, uploadCount: nextUploadCount }));
  };

  const handleToggleCookbook = async (recipe: Recipe) => {
    const nextSaved = !recipe.isSavedToCookbook;
    await toggleRecipeCookbookSaved(uid, recipe, nextSaved, recipes);
    setRecipes((prev) =>
      prev.map((r) => (r.id === recipe.id ? { ...r, isSavedToCookbook: nextSaved } : r))
    );
    if (modalRecipe && 'id' in modalRecipe && modalRecipe.id === recipe.id) {
      setModalRecipe({ ...recipe, isSavedToCookbook: nextSaved });
    }
  };

  const handleRemoveRecipe = async (recipe: Recipe) => {
    await removeRecipe(uid, recipe.id, recipes);
    setRecipes((prev) => prev.filter((r) => r.id !== recipe.id));
  };

  const handleSaveSuggested = async (recipe: Recipe) => {
    const saved = await persistRecipe(uid, recipe, recipes);
    setRecipes((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
  };

  const handleLogMealFromRecipe = async (
    recipe: Recipe | SuggestedRecipe,
    dateKey: string,
    mealSlot: MealType,
    servings: number
  ) => {
    const mult = Math.max(0.25, servings);
    const log: MealLog = {
      id: createClientId('log'),
      userId: uid || 'guest',
      dateKey,
      mealSlot,
      recipeId: 'id' in recipe && recipe.id ? recipe.id : '',
      title: recipe.title,
      servings: mult,
      calories: Math.round(recipe.calories * mult),
      protein: Number((recipe.protein * mult).toFixed(1)),
      carbs: Number((recipe.carbs * mult).toFixed(1)),
      fat: Number((recipe.fat * mult).toFixed(1)),
      estimatedCost: Number((recipe.estimatedCost * mult).toFixed(2)),
      createdAt: new Date().toISOString(),
    };
    const savedLog = await persistMealLog(uid, log, mealLogs);
    setMealLogs((prev) => [savedLog, ...prev]);
  };

  const handleAddMealLog = async (log: MealLog) => {
    const savedLog = await persistMealLog(uid, log, mealLogs);
    setMealLogs((prev) => [savedLog, ...prev]);
  };

  const handleDeleteMealLog = async (logId: string) => {
    await removeMealLog(uid, logId, mealLogs);
    setMealLogs((prev) => prev.filter((l) => l.id !== logId));
  };

  const handleSavePreferences = async (nextProfile: UserProfile) => {
    const saved = await saveProfilePreferences(uid, nextProfile);
    setProfile(saved);
  };

  const recentUploads = recipes.filter((r) => r.source === 'upload');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <a
            href="#scan"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('scan');
            }}
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Krave
          </a>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-orange-600 text-slate-900'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary account action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleAuthAction}
              className="krave-tactile-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {user ? (
                <>
                  <LogOut className="w-3.5 h-3.5 text-slate-500" />
                  <span>{user.displayName?.split(' ')[0] || 'Account'} · Sign Out</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 text-orange-600" />
                  <span>Sign In to Sync</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-5 overflow-x-auto"
          aria-label="Mobile navigation"
        >
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`text-xs font-medium pb-1 border-b-2 whitespace-nowrap shrink-0 ${
                  active ? 'border-orange-600 text-slate-900' : 'border-transparent text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {authError ? (
          <div className="mb-6 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            {authError}
          </div>
        ) : null}

        {!authReady || loadingData ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-8 w-64 bg-slate-200 rounded-lg" />
            <div className="h-64 bg-white border border-slate-200 rounded-2xl" />
          </div>
        ) : (
          <>
            {activeTab === 'scan' ? (
              <FoodScannerView
                profile={profile}
                recentUploads={recentUploads}
                onRecipeAnalyzed={handleRecipeAnalyzed}
                onToggleCookbook={handleToggleCookbook}
                onLogMeal={handleLogMealFromRecipe}
                onOpenRecipe={(rec) => setModalRecipe(rec)}
                onGoToDiscover={() => setActiveTab('discover')}
              />
            ) : null}

            {activeTab === 'cookbook' ? (
              <CookbookView
                recipes={recipes}
                onOpenRecipe={(rec) => setModalRecipe(rec)}
                onRemoveFromCookbook={handleRemoveRecipe}
                onQuickLog={handleLogMealFromRecipe}
                onGoToScanner={() => setActiveTab('scan')}
              />
            ) : null}

            {activeTab === 'tracker' ? (
              <WeeklyTrackerView
                profile={profile}
                recipes={recipes}
                mealLogs={mealLogs}
                onAddMealLog={handleAddMealLog}
                onDeleteMealLog={handleDeleteMealLog}
              />
            ) : null}

            {activeTab === 'discover' ? (
              <DiscoverView
                profile={profile}
                recipes={recipes}
                onSavePreferences={handleSavePreferences}
                onSaveSuggestedToCookbook={handleSaveSuggested}
                onOpenSuggested={(rec) => setModalRecipe(rec)}
                onGoToScanner={() => setActiveTab('scan')}
              />
            ) : null}

            {activeTab === 'progress' ? (
              <ProgressChartsView
                profile={profile}
                mealLogs={mealLogs}
                onGoToTracker={() => setActiveTab('tracker')}
              />
            ) : null}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>Krave · College Meal Scanner, Cookbook &amp; Macro Tracker</span>
          <span>
            {user
              ? 'Cloud Synced via Firebase'
              : 'Guest Mode (local browser storage · sign in anytime to sync)'}
          </span>
        </div>
      </footer>

      {modalRecipe ? (
        <RecipeDetailModal
          recipe={modalRecipe}
          onClose={() => setModalRecipe(null)}
          isSaved={Boolean(
            'id' in modalRecipe && modalRecipe.id
              ? recipes.find((r) => r.id === modalRecipe.id)?.isSavedToCookbook
              : recipes.some((r) => r.title === modalRecipe.title && r.isSavedToCookbook)
          )}
          onSaveToCookbook={async () => {
            if ('id' in modalRecipe && modalRecipe.id) {
              const existing = recipes.find((r) => r.id === modalRecipe.id);
              if (existing) {
                await handleToggleCookbook(existing);
                return;
              }
            }
            const now = new Date().toISOString();
            await handleSaveSuggested({
              ...(modalRecipe as SuggestedRecipe),
              id: createClientId('rec'),
              userId: uid || 'guest',
              imageThumb: modalRecipe.imageThumb || '',
              isSavedToCookbook: true,
              createdAt: now,
              updatedAt: now,
            });
          }}
          onLogMeal={async (dateKey, mealSlot, servings) => {
            await handleLogMealFromRecipe(modalRecipe, dateKey, mealSlot, servings);
          }}
        />
      ) : null}
    </div>
  );
}
