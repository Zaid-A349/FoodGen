import React, { useState } from 'react';
import { Sparkles, Utensils, AlertCircle } from 'lucide-react';

const QUICK_STAPLES = ['Eggs', 'Spinach', 'Onion', 'Garlic', 'Cheddar', 'Rice', 'Chicken', 'Tomatoes'];

function parseIngredients(text) {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function IngredientInput({ onGenerate, loading }) {
  const [input, setInput] = useState('');
  const [validationError, setValidationError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim()) {
      setValidationError('Please type in at least one ingredient from your fridge or pantry.');
      return;
    }
    setValidationError('');
    onGenerate(input);
  };

  const currentItems = parseIngredients(input);

  const handleQuickToggle = (preset) => {
    setInput((prev) => {
      const items = parseIngredients(prev);
      const exists = items.some((item) => item.toLowerCase() === preset.toLowerCase());
      if (exists) {
        return items
          .filter((item) => item.toLowerCase() !== preset.toLowerCase())
          .join(', ');
      }
      return [...items, preset].join(', ');
    });
    setValidationError('');
  };

  return (
    <div className="card ingredient-input-card">
      <div className="card-header">
        <div className="icon-badge">
          <Utensils className="icon" size={24} />
        </div>
        <div>
          <h2 className="card-title">What are we cooking today?</h2>
          <p className="card-subtitle">List your ingredients and our AI chef will create a custom recipe for you.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="input-form">
        <div className="textarea-wrapper">
          <textarea
            id="ingredient-input-textarea"
            className={`ingredient-textarea ${validationError ? 'input-error' : ''}`}
            rows={4}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (e.target.value.trim()) setValidationError('');
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                if (loading) return;
                if (!input.trim()) {
                  setValidationError('Please type in at least one ingredient from your fridge or pantry.');
                  return;
                }
                setValidationError('');
                onGenerate(input);
              }
            }}
            placeholder="e.g. 2 eggs, spinach, half an onion, cheddar cheese, leftover rice, butter"
            title="Tip: Press Ctrl+Enter (or Cmd+Enter) to generate"
            disabled={loading}
          />
          {validationError && (
            <div className="validation-message">
              <AlertCircle size={16} />
              <span>{validationError}</span>
            </div>
          )}
        </div>

        <div className="quick-tags-container">
          <span className="quick-tags-label">Quick staples:</span>
          {QUICK_STAPLES.map((tag) => {
            const isAdded = currentItems.some((item) => item.toLowerCase() === tag.toLowerCase());
            return (
              <button
                key={tag}
                type="button"
                className={`tag-btn ${isAdded ? 'active' : ''}`}
                onClick={() => handleQuickToggle(tag)}
                disabled={loading}
                aria-pressed={isAdded}
                title={isAdded ? `Remove ${tag}` : `Add ${tag}`}
              >
                {isAdded ? `✓ ${tag}` : `+ ${tag}`}
              </button>
            );
          })}
        </div>

        <button
          id="generate-recipe-button"
          type="submit"
          className="btn btn-primary generate-btn"
          disabled={loading || !input.trim()}
        >
          {loading ? (
            <>
              <span className="spinner" />
              <span>Chef is Cooking Up Recipe...</span>
            </>
          ) : (
            <>
              <Sparkles size={20} />
              <span>Generate Recipe</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
