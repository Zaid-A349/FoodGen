import React, { useState, useEffect, useRef } from 'react';
import { Clock, Flame, UtensilsCrossed, Share2, Check } from 'lucide-react';
import ServingsScaler from './ServingsScaler';
import IngredientList from './IngredientList';
import StepList from './StepList';
import VideoTutorials from './VideoTutorials';

export default function RecipeCard({ recipe }) {
  const [currentServings, setCurrentServings] = useState(recipe.base_servings);
  const [activeSwaps, setActiveSwaps] = useState({});
  const [hoveredIngredientId, setHoveredIngredientId] = useState(null);
  const [copied, setCopied] = useState(false);
  const copyTimeoutRef = useRef(null);

  useEffect(() => {
    setCurrentServings(recipe.base_servings);
    setActiveSwaps({});
    setHoveredIngredientId(null);
    setCopied(false);
  }, [recipe]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const handleSwapChange = (id, newName) => {
    setActiveSwaps((prev) => ({
      ...prev,
      [id]: newName
    }));
  };

  const totalTime = (recipe.prep_time_minutes || 0) + (recipe.cook_time_minutes || 0);

  const handleShare = () => {
    if (!navigator.clipboard?.writeText) return;

    const scaleFactor = currentServings / (recipe.base_servings || 1);
    const ingredientLines = recipe.ingredients.map((ing) => {
      const scaled = Math.round(ing.amount * scaleFactor * 100) / 100;
      const name = activeSwaps[ing.id] || ing.name;
      const unitPart = ing.unit ? ` ${ing.unit}` : '';
      return `- ${scaled}${unitPart} ${name}`;
    });
    const stepLines = recipe.steps.map(
      (step) => `${step.step_number}. ${step.instruction}`
    );

    const text = [
      recipe.title,
      '',
      recipe.description,
      '',
      `Prep: ${recipe.prep_time_minutes} mins | Cook: ${recipe.cook_time_minutes} mins | Total: ${totalTime} mins | Servings: ${currentServings}`,
      '',
      'Ingredients:',
      ...ingredientLines,
      '',
      'Instructions:',
      ...stepLines,
      '',
      'Generated with RecipeGen'
    ].join('\n');

    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };

  return (
    <article className="card recipe-card">
      <header className="recipe-header">
        <div className="header-badge">
          <UtensilsCrossed size={16} />
          <span>Custom Recipe</span>
        </div>

        <h1 className="recipe-title">{recipe.title}</h1>
        <p className="recipe-description">{recipe.description}</p>

        <div className="metrics-bar">
          <div className="metric-pill">
            <Clock size={16} className="metric-icon" />
            <div className="metric-data">
              <span className="metric-label">Prep Time</span>
              <span className="metric-value">{recipe.prep_time_minutes} mins</span>
            </div>
          </div>

          <div className="metric-pill">
            <Flame size={16} className="metric-icon flame" />
            <div className="metric-data">
              <span className="metric-label">Cook Time</span>
              <span className="metric-value">{recipe.cook_time_minutes} mins</span>
            </div>
          </div>

          <div className="metric-pill highlighted">
            <Clock size={16} className="metric-icon" />
            <div className="metric-data">
              <span className="metric-label">Total Time</span>
              <span className="metric-value">{totalTime} mins</span>
            </div>
          </div>

          <button
            type="button"
            className="btn-share"
            onClick={handleShare}
            title="Copy Recipe Summary"
          >
            {copied ? <Check size={16} /> : <Share2 size={16} />}
            <span>{copied ? 'Copied!' : 'Share'}</span>
          </button>
        </div>
      </header>

      <section className="recipe-body">
        <ServingsScaler
          baseServings={recipe.base_servings}
          currentServings={currentServings}
          onChangeServings={setCurrentServings}
        />

        <div className="recipe-grid">
          <IngredientList
            ingredients={recipe.ingredients}
            baseServings={recipe.base_servings}
            currentServings={currentServings}
            activeSwaps={activeSwaps}
            onSwapChange={handleSwapChange}
            hoveredIngredientId={hoveredIngredientId}
            onHoverIngredient={setHoveredIngredientId}
          />

          <StepList
            steps={recipe.steps}
            ingredients={recipe.ingredients}
            activeSwaps={activeSwaps}
            hoveredIngredientId={hoveredIngredientId}
            onHoverIngredient={setHoveredIngredientId}
          />
        </div>

        <VideoTutorials recipeTitle={recipe.title} />
      </section>
    </article>
  );
}
