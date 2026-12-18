import React from 'react';
import { Users, Minus, Plus, RotateCcw } from 'lucide-react';

export default function ServingsScaler({ baseServings, currentServings, onChangeServings }) {
  const isScaled = currentServings !== baseServings;

  return (
    <div className="servings-scaler-container">
      <div className="servings-label-group">
        <Users size={20} className="servings-icon" />
        <span className="servings-title">Servings:</span>
        <span className="servings-count">{currentServings} {currentServings === 1 ? 'person' : 'people'}</span>
        {isScaled && (
          <span className="base-servings-badge">
            (Base: {baseServings})
          </span>
        )}
      </div>

      <div className="servings-controls">
        <button
          type="button"
          className="btn-stepper"
          onClick={() => onChangeServings(Math.max(1, currentServings - 1))}
          disabled={currentServings <= 1}
          aria-label="Decrease servings"
        >
          <Minus size={16} />
        </button>

        <span className="servings-value-display">{currentServings}</span>

        <button
          type="button"
          className="btn-stepper"
          onClick={() => onChangeServings(currentServings + 1)}
          aria-label="Increase servings"
        >
          <Plus size={16} />
        </button>

        {isScaled && (
          <button
            type="button"
            className="btn-reset-servings"
            onClick={() => onChangeServings(baseServings)}
            title="Reset to base servings"
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>
        )}
      </div>
    </div>
  );
}
