/**
 * API client function to request recipe generation from Express backend.
 * @param {string} ingredients - Free-form string of ingredients.
 * @param {AbortSignal} [signal] - Optional AbortSignal for race-condition protection.
 */
export async function generateRecipeApi(ingredients, signal) {
  try {
    const response = await fetch('/api/generate-recipe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ingredients }),
      signal
    });

    const body = await response.json().catch(() => null);

    if (!response.ok) {
      if (body && !body.success) {
        return {
          success: false,
          errorType: body.errorType || 'API_FAILURE',
          message: body.message || `Server returned status ${response.status}`
        };
      }
      return {
        success: false,
        errorType: 'API_FAILURE',
        message: `HTTP error ${response.status}: Failed to generate recipe`
      };
    }

    if (!body || !body.success) {
      return {
        success: false,
        errorType: body?.errorType || 'MALFORMED_JSON',
        message: body?.message || 'Invalid server response'
      };
    }

    return {
      success: true,
      data: body.data
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      throw err; // Re-throw AbortError so caller knows request was deliberately cancelled
    }
    return {
      success: false,
      errorType: 'API_FAILURE',
      message: err.message || 'Network error: Unable to connect to backend server'
    };
  }
}

/**
 * Fetch 2-3 video tutorial suggestions for a generated recipe title.
 * @param {string} title - Recipe title to search tutorials for.
 * @param {'youtube' | 'dailymotion'} [source] - Video platform preference (defaults to YouTube).
 * @param {AbortSignal} [signal] - Optional AbortSignal.
 */
export async function fetchRecipeVideosApi(title, source = 'youtube', signal) {
  const response = await fetch(
    `/api/recipe-videos?title=${encodeURIComponent(title)}&source=${encodeURIComponent(source)}`,
    { signal }
  );
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success) {
    throw new Error(body?.message || 'Unable to load video tutorials');
  }
  return body;
}
