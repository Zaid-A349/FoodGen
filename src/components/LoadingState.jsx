import React, { useState, useEffect } from 'react';
import { ChefHat, Sparkles } from 'lucide-react';

const MESSAGES = [
  "Inspecting your fridge ingredients...",
  "Pairing flavor profiles & calculating proportions...",
  "Formulating cooking instructions & steps...",
  "Analyzing possible ingredient swaps...",
  "Plating your custom structured recipe..."
];

export default function LoadingState() {
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setMsgIdx((prev) => (prev + 1) % MESSAGES.length);
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="card loading-card">
      <div className="loading-animation-container">
        <div className="hat-pulse">
          <ChefHat size={48} className="chef-icon" />
        </div>
        <div className="orbit-ring" />
      </div>

      <h3 className="loading-title">Creating Your Recipe</h3>
      <p className="loading-status">
        <Sparkles size={16} className="sparkle-icon" />
        <span>{MESSAGES[msgIdx]}</span>
      </p>

      <div className="skeleton-container">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-text" />
        <div className="skeleton skeleton-text short" />
        <div className="skeleton-grid">
          <div className="skeleton skeleton-box" />
          <div className="skeleton skeleton-box" />
          <div className="skeleton skeleton-box" />
        </div>
      </div>
    </div>
  );
}
