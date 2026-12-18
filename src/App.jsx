import React from 'react';
import { Sparkles, ShoppingBag } from 'lucide-react';
import { useRecipeGenerator } from './hooks/useRecipeGenerator';
import IngredientInput from './components/IngredientInput';
import LoadingState from './components/LoadingState';
import ErrorState from './components/ErrorState';
import RecipeCard from './components/RecipeCard';

export default function App() {
  const {
    recipe,
    loading,
    error,
    errorType,
    generateRecipe,
    retry
  } = useRecipeGenerator();

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="brand-wrapper">
          <span className="brand-logo" aria-hidden="true">
            <svg width="44" height="44" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="recipegen-logo-grad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fbbf24" />
                  <stop offset="55%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#ea580c" />
                </linearGradient>
              </defs>
              <rect width="48" height="48" rx="14" fill="url(#recipegen-logo-grad)" />
              <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="13.25" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
              <g transform="translate(-1.5, 1)">
                <path
                  d="M16 27C12.5 27 11 24 11.5 21C12 18.5 14 17.5 16.5 18C18 12.5 30 12.5 31.5 18C34 17.5 36 18.5 36.5 21C37 24 35.5 27 32 27V33C32 34.1 31.1 35 30 35H18C16.9 35 16 34.1 16 33V27Z"
                  stroke="#ffffff"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path d="M16 30.5H32" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
              </g>
              <path
                d="M37 7L38.1 9.9L41 11L38.1 12.1L37 15L35.9 12.1L33 11L35.9 9.9L37 7Z"
                fill="#ffffff"
              />
            </svg>
          </span>
          <h1 className="app-title">RecipeGen</h1>
        </div>
        <p className="app-subtitle">
          Turn whatever is in your fridge into a structured, interactive recipe powered by Gemini AI.
        </p>
      </header>

      <main>
        <IngredientInput
          onGenerate={generateRecipe}
          loading={loading}
        />

        {/* Dynamic State Display */}
        {loading && <LoadingState />}

        {!loading && error && (
          <ErrorState
            error={error}
            errorType={errorType}
            onRetry={retry}
          />
        )}

        {!loading && !error && recipe && (
          <RecipeCard recipe={recipe} />
        )}

        {!loading && !error && !recipe && (
          <div className="card empty-card">
            <div className="empty-illustration">
              <ShoppingBag size={48} strokeWidth={1.5} />
            </div>
            <h3 className="empty-title">Ready to cook something great?</h3>
            <p className="empty-desc">
              Type or paste your available ingredients above and tap <strong>Generate Recipe</strong>. 
              You'll get an interactive recipe with scaling, ingredient swaps, and step-by-step checklists!
            </p>
          </div>
        )}
      </main>

      <footer className="app-footer">
        <Sparkles size={14} className="footer-brand-icon" />
        <span className="footer-brand-name">RecipeGen</span>
        <span className="footer-sep" aria-hidden="true">·</span>
        <span className="footer-intro">
          Turn everyday ingredients into interactive recipes with live scaling &amp; guided timers.
        </span>
      </footer>
    </div>
  );
}
