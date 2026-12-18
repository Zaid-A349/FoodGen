import React from 'react';
import { AlertTriangle, RefreshCw, Code2, Server, HelpCircle } from 'lucide-react';

export default function ErrorState({ error, errorType, onRetry }) {
  const getErrorDetails = () => {
    switch (errorType) {
      case 'MALFORMED_JSON':
        return {
          icon: <Code2 className="error-icon" size={32} />,
          title: "Malformed Recipe Format",
          badge: "Parser Error",
          desc: error || "The AI model returned data that could not be parsed into a structured recipe."
        };
      case 'EMPTY_RESPONSE':
        return {
          icon: <HelpCircle className="error-icon" size={32} />,
          title: "Empty or Incomplete Recipe",
          badge: "Incomplete Output",
          desc: error || "The model returned a response with missing ingredients or steps. Try adding more detailed ingredient names."
        };
      case 'API_FAILURE':
        return {
          icon: <Server className="error-icon" size={32} />,
          title: "Server or API Connection Failure",
          badge: "Network Error",
          desc: error || "Unable to reach the Gemini API service. Please check your API key in server/.env or internet connection."
        };
      default:
        return {
          icon: <AlertTriangle className="error-icon" size={32} />,
          title: "Recipe Generation Error",
          badge: "Error",
          desc: error || "Something went wrong while generating the recipe."
        };
    }
  };

  const details = getErrorDetails();

  return (
    <div className="card error-card">
      <div className="error-header">
        <div className="error-badge-icon">
          {details.icon}
        </div>
        <span className="error-tag">{details.badge}</span>
      </div>

      <h3 className="error-title">{details.title}</h3>
      <p className="error-description">{details.desc}</p>

      <div className="error-actions">
        <button
          id="retry-button"
          onClick={onRetry}
          className="btn btn-primary retry-btn"
        >
          <RefreshCw size={18} />
          <span>Try Again</span>
        </button>
      </div>
    </div>
  );
}
