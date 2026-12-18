import React, { useState, useEffect } from 'react';
import { Check, Repeat } from 'lucide-react';

function formatAmount(amount) {
  if (typeof amount !== 'number' || isNaN(amount)) return '';
  // Format to neat decimal (at most 2 decimals)
  const rounded = Math.round(amount * 100) / 100;
  return rounded.toString();
}

export default function IngredientList({
  ingredients,
  baseServings,
  currentServings,
  activeSwaps = {},
  onSwapChange,
  hoveredIngredientId,
  onHoverIngredient
}) {
  const [checkedMap, setCheckedMap] = useState({});

  useEffect(() => {
    setCheckedMap({});
  }, [ingredients]);

  const scaleFactor = currentServings / baseServings;

  const toggleCheck = (id) => {
    setCheckedMap((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const totalChecked = Object.values(checkedMap).filter(Boolean).length;

  return (
    <div className="ingredient-list-section">
      <div className="section-header">
        <h3 className="section-title">Ingredients</h3>
        <span className="checklist-progress">
          {totalChecked} / {ingredients.length} checked
        </span>
      </div>

      <ul className="ingredient-ul">
        {ingredients.map((ing) => {
          const isChecked = !!checkedMap[ing.id];
          const currentName = activeSwaps[ing.id] || ing.name;
          const scaledAmount = ing.amount * scaleFactor;
          const formattedAmount = formatAmount(scaledAmount);
          const uniqueSwaps = Array.isArray(ing.swaps)
            ? [...new Set(ing.swaps.filter((s) => s && s !== ing.name))]
            : [];
          const hasSwaps = uniqueSwaps.length > 0;
          const isHighlighted = hoveredIngredientId === ing.id;

          return (
            <li
              key={ing.id}
              className={`ingredient-item ${isChecked ? 'item-checked' : ''} ${isHighlighted ? 'linked-highlight' : ''}`}
              onMouseEnter={() => onHoverIngredient && onHoverIngredient(ing.id)}
              onMouseLeave={() => onHoverIngredient && onHoverIngredient(null)}
            >
              <label className="checkbox-container">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleCheck(ing.id)}
                  className="hidden-checkbox"
                />
                <span className={`custom-checkbox ${isChecked ? 'checked' : ''}`}>
                  {isChecked && <Check size={14} strokeWidth={3} />}
                </span>

                <span className="ingredient-amount-unit">
                  {formattedAmount} {ing.unit}
                </span>

                <span className={`ingredient-name ${isChecked ? 'strikethrough' : ''}`}>
                  {currentName}
                </span>
              </label>

              {hasSwaps && (
                <div className="swap-selector-wrapper">
                  <span className="swap-label">
                    <Repeat size={12} />
                    <span>Swap:</span>
                  </span>
                  <select
                    className="swap-select"
                    value={currentName}
                    onChange={(e) => onSwapChange && onSwapChange(ing.id, e.target.value)}
                  >
                    <option value={ing.name}>{ing.name} (Original)</option>
                    {uniqueSwaps.map((swapName) => (
                      <option key={swapName} value={swapName}>
                        {swapName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
