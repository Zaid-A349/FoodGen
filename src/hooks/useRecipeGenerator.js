import { useState, useRef, useCallback } from 'react';
import { generateRecipeApi } from '../lib/api';
import { validateRecipe } from '../lib/validateRecipe';

export function useRecipeGenerator() {
  const [recipe, setRecipe] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [errorType, setErrorType] = useState(null);
  const [lastIngredients, setLastIngredients] = useState('');

  // Refs for race condition protection
  const abortControllerRef = useRef(null);
  const currentRequestIdRef = useRef(0);

  const generateRecipe = useCallback(async (ingredientsStr) => {
    const trimmedInput = ingredientsStr ? ingredientsStr.trim() : '';

    if (!trimmedInput) {
      setError('Please type in at least one ingredient.');
      setErrorType('INVALID_INPUT');
      return;
    }

    // Cancel any previous in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Increment request counter to track latest request ID
    const requestId = ++currentRequestIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError(null);
    setErrorType(null);
    setLastIngredients(trimmedInput);

    try {
      const result = await generateRecipeApi(trimmedInput, controller.signal);

      // Guard: Ignore response if a newer request has already been issued
      if (requestId !== currentRequestIdRef.current) {
        return;
      }

      if (!result.success) {
        setRecipe(null);
        setError(result.message);
        setErrorType(result.errorType || 'API_FAILURE');
        return;
      }

      // Client-side schema validation
      const validation = validateRecipe(result.data);

      if (!validation.valid) {
        setRecipe(null);
        setError(validation.errorMessage);
        setErrorType(validation.errorType || 'MALFORMED_JSON');
        return;
      }

      // Success! Update recipe state
      setRecipe(validation.cleanedData);
      setError(null);
      setErrorType(null);

    } catch (err) {
      if (err.name === 'AbortError') {
        // Request was aborted due to a newer submit; safely ignore
        return;
      }

      if (requestId === currentRequestIdRef.current) {
        setRecipe(null);
        setError(err.message || 'An unexpected error occurred while generating your recipe.');
        setErrorType('API_FAILURE');
      }
    } finally {
      if (requestId === currentRequestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const retry = useCallback(() => {
    if (lastIngredients) {
      generateRecipe(lastIngredients);
    }
  }, [lastIngredients, generateRecipe]);

  const resetError = useCallback(() => {
    setError(null);
    setErrorType(null);
  }, []);

  return {
    recipe,
    loading,
    error,
    errorType,
    lastIngredients,
    generateRecipe,
    retry,
    resetError
  };
}
