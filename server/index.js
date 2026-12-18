import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from server directory first, then root as fallback
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const makeFallbackId = (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 11)}`;

const IngredientSchema = z.object({
  id: z.string().default(() => makeFallbackId('ing')).transform((val) => val.trim() || makeFallbackId('ing')),
  name: z.string().min(1, "Ingredient name cannot be empty"),
  amount: z.number().positive("Amount must be greater than 0"),
  unit: z.string().default(''),
  swaps: z.array(z.string()).default([])
});

const StepSchema = z.object({
  id: z.string().default(() => makeFallbackId('step')).transform((val) => val.trim() || makeFallbackId('step')),
  instruction: z.string().min(1, "Instruction cannot be empty"),
  step_number: z.number().int().positive(),
  timer_seconds: z.number().nonnegative().default(0).transform((val) => Math.round(val)),
  ingredient_ids: z.array(z.string()).default([])
});

const RecipeSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  base_servings: z.number().int().positive("Base servings must be a positive integer"),
  prep_time_minutes: z.number().nonnegative("Prep time must be a non-negative number"),
  cook_time_minutes: z.number().nonnegative("Cook time must be a non-negative number"),
  ingredients: z.array(IngredientSchema).min(1, "Recipe must contain at least one ingredient"),
  steps: z.array(StepSchema).min(1, "Recipe must contain at least one step")
});

const geminiResponseSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    base_servings: { type: Type.NUMBER },
    prep_time_minutes: { type: Type.NUMBER },
    cook_time_minutes: { type: Type.NUMBER },
    ingredients: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          amount: { type: Type.NUMBER },
          unit: { type: Type.STRING },
          swaps: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        },
        required: ["id", "name", "amount", "unit", "swaps"]
      }
    },
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          instruction: { type: Type.STRING },
          step_number: { type: Type.NUMBER },
          timer_seconds: { type: Type.NUMBER },
          ingredient_ids: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        },
        required: ["id", "instruction", "step_number", "timer_seconds", "ingredient_ids"]
      }
    }
  },
  required: [
    "title",
    "description",
    "base_servings",
    "prep_time_minutes",
    "cook_time_minutes",
    "ingredients",
    "steps"
  ]
};

function isNonRetryableGeminiError(err) {
  const status = err?.status ?? err?.code;
  if (status === 401 || status === 403) return true;
  const msg = String(err?.message || '');
  return status === 400 && /API_KEY_INVALID|API key not valid/i.test(msg);
}

app.post('/api/generate-recipe', async (req, res) => {
  const { ingredients } = req.body || {};

  if (!ingredients || typeof ingredients !== 'string' || !ingredients.trim()) {
    return res.status(400).json({
      success: false,
      errorType: 'INVALID_INPUT',
      message: 'Please provide a non-empty list of ingredients.'
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return res.status(500).json({
      success: false,
      errorType: 'API_FAILURE',
      message: 'Gemini API key is not configured on the server. Please add your GEMINI_API_KEY to server/.env.'
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    const systemInstruction = `You are a world-class chef assistant.
Your task is to take a free-form list of ingredients provided by the user and create a complete, realistic, delicious recipe.
Rules:
1. Use the provided ingredients as the primary basis for the recipe. You may include common pantry staples (like salt, oil, water, pepper, garlic, onion, sugar, spices, blends, seasonings and other common things) if needed.
2. Provide common recipes means add ingredients which are commonly used in that recipe you are providing for example if ingredients are milk, tea leaves then provide tea recipe and add sugar, water, cardamom, ginger, etc. if needed(in this you can just simply add sugar not too many ingredients if common recipe is completed).
3. Most of the recipe should be in India region, not compulsory but try to make it Indian recipe.
4. Provide 1-2 realistic ingredient swap alternatives for ingredients in the recipe (e.g., "kale" for "spinach", "olive oil" for "butter").
5. You MUST return ONLY structured JSON matching the provided schema. Do NOT include markdown code blocks, prose before or after, or extra text.
6. Ensure base_servings, prep_time_minutes, and cook_time_minutes are realistic positive numbers.
7. All ingredient amounts must be positive numbers and units should be standard kitchen units (e.g., 'g', 'cup', 'tbsp', 'tsp', 'pinch', or empty string for countable items like 'egg').
8. For each step, set timer_seconds to the duration in seconds if that step has a timed cooking, simmering, boiling, baking, or resting period (e.g. 300 for 5 minutes), or 0 if no timer is needed.
9. For each step, include ingredient_ids listing the exact id strings from the ingredients array that are used in that step (or [] if none).`;

    const prompt = `Available ingredients: ${ingredients.trim()}`;

    const candidateModels = [
      'gemini-flash-lite-latest',
      'gemini-3-flash-preview',
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash'
    ];
    let response;
    let lastError;

    for (const modelName of candidateModels) {
      try {
        response = await ai.models.generateContent({
          model: modelName,
          contents: [
            { role: 'user', parts: [{ text: prompt }] }
          ],
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: geminiResponseSchema,
            temperature: 0.7,
            abortSignal: AbortSignal.timeout(15000)
          }
        });
        if (response && response.text) break;
      } catch (err) {
        console.warn(`Model ${modelName} call failed:`, err.message);
        lastError = err;
        if (isNonRetryableGeminiError(err)) {
          break;
        }
      }
    }

    if (!response || !response.text) {
      throw lastError || new Error('Failed to generate content with available Gemini models');
    }

    const rawText = response.text;
    if (!rawText || !rawText.trim()) {
      return res.status(422).json({
        success: false,
        errorType: 'EMPTY_RESPONSE',
        message: 'The model generated an empty response. Please try again.'
      });
    }

    let parsedJSON;
    try {
      parsedJSON = JSON.parse(rawText);
    } catch (parseError) {
      console.error("JSON parse error:", parseError, "Raw output:", rawText);
      return res.status(422).json({
        success: false,
        errorType: 'MALFORMED_JSON',
        message: 'Failed to parse model response as valid JSON.',
        raw: rawText
      });
    }

    // Validate with Zod
    const validationResult = RecipeSchema.safeParse(parsedJSON);

    if (!validationResult.success) {
      console.error("Validation failed:", validationResult.error);

      // Check if failure is due to empty ingredients or steps arrays
      const isIngredientsEmpty = Array.isArray(parsedJSON.ingredients) && parsedJSON.ingredients.length === 0;
      const isStepsEmpty = Array.isArray(parsedJSON.steps) && parsedJSON.steps.length === 0;

      if (isIngredientsEmpty || isStepsEmpty) {
        return res.status(422).json({
          success: false,
          errorType: 'EMPTY_RESPONSE',
          message: 'The generated recipe was missing ingredients or steps. Please try again with a clearer list of ingredients.'
        });
      }

      return res.status(422).json({
        success: false,
        errorType: 'MALFORMED_JSON',
        message: 'The model returned JSON that did not match the expected schema.',
        details: validationResult.error.issues
      });
    }


    return res.json({
      success: true,
      data: validationResult.data
    });

  } catch (err) {
    console.error("Gemini API Error:", err);
    return res.status(500).json({
      success: false,
      errorType: 'API_FAILURE',
      message: err.message || 'An unexpected error occurred while communicating with the Gemini API.'
    });
  }
});

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

app.get('/', (req, res) => {
  const rawFrontendUrl = process.env.FRONTEND_URL || `${req.protocol}://${req.hostname}:3000`;
  const safeFrontendUrl = escapeHtml(rawFrontendUrl);
  res.status(200).send(`<!DOCTYPE html>
<html lang="en">
  <head><meta charset="UTF-8" /><title>RecipeGen API</title></head>
  <body style="font-family:system-ui,sans-serif;padding:24px;">
    <p>RecipeGen backend is running. <a href="${safeFrontendUrl}">Open RecipeGen</a></p>
  </body>
</html>`);
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

const videoCache = new Map();
const VIDEO_CACHE_TTL_MS = 30 * 60 * 1000;

function getCachedVideos(key) {
  const entry = videoCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > VIDEO_CACHE_TTL_MS) {
    videoCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCachedVideos(key, data) {
  if (videoCache.size >= 100) {
    const oldestKey = videoCache.keys().next().value;
    videoCache.delete(oldestKey);
  }
  videoCache.set(key, { timestamp: Date.now(), data });
}

function decodeHtmlEntities(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

async function queryYouTube(searchQuery, apiKey) {
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('videoEmbeddable', 'true');
  url.searchParams.set('safeSearch', 'moderate');
  url.searchParams.set('relevanceLanguage', 'hi');
  url.searchParams.set('regionCode', 'IN');
  url.searchParams.set('maxResults', '3');
  url.searchParams.set('q', searchQuery);
  url.searchParams.set('key', apiKey);

  const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!resp.ok) {
    throw new Error(`YouTube API returned ${resp.status}`);
  }
  const data = await resp.json();
  const items = Array.isArray(data.items) ? data.items : [];
  return items
    .filter((item) => item?.id?.videoId && item?.snippet)
    .slice(0, 3)
    .map((item) => ({
      id: item.id.videoId,
      platform: 'YouTube',
      title: decodeHtmlEntities(item.snippet.title),
      channel: decodeHtmlEntities(item.snippet.channelTitle || 'YouTube'),
      thumbnail: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.medium?.url || '',
      url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
      embedUrl: `https://www.youtube.com/embed/${item.id.videoId}?autoplay=1`,
      durationSeconds: null
    }));
}

async function fetchYouTubeVideos(query, apiKey) {
  const hindiVideos = await queryYouTube(`${query} recipe hindi`, apiKey);
  if (hindiVideos.length > 0) {
    return hindiVideos;
  }
  return queryYouTube(`${query} recipe`, apiKey);
}

async function fetchDailymotionQuery(searchText, languageCode = '') {
  const url = new URL('https://api.dailymotion.com/videos');
  url.searchParams.set('search', searchText);
  if (languageCode) {
    url.searchParams.set('languages', languageCode);
  }
  url.searchParams.set('fields', 'id,title,owner.screenname,thumbnail_480_url,embed_url,url,duration');
  url.searchParams.set('limit', '3');
  url.searchParams.set('family_filter', '1');

  const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!resp.ok) {
    throw new Error(`Dailymotion API returned ${resp.status}`);
  }
  const data = await resp.json();
  return Array.isArray(data.list) ? data.list : [];
}

function mergeUniqueDailymotion(target, candidates) {
  const seen = new Set(target.map((v) => v.id));
  for (const item of candidates) {
    if (!seen.has(item.id) && target.length < 3) {
      seen.add(item.id);
      target.push(item);
    }
  }
}

async function fetchDailymotionVideos(query) {
  // Prioritize Hindi videos first, then broaden if fewer than 3 matches exist
  const list = await fetchDailymotionQuery(`${query} recipe`, 'hi');

  if (list.length < 3) {
    const hindiTextMatches = await fetchDailymotionQuery(`${query} recipe hindi`);
    mergeUniqueDailymotion(list, hindiTextMatches);
  }

  if (list.length < 3) {
    const generalMatches = await fetchDailymotionQuery(`${query} recipe`);
    mergeUniqueDailymotion(list, generalMatches);
  }

  if (list.length < 2) {
    const words = query.split(/\s+/).filter(Boolean);
    if (words.length > 2) {
      const simplified = `${words.slice(-2).join(' ')} recipe`;
      const fallbackList = await fetchDailymotionQuery(simplified, 'hi');
      mergeUniqueDailymotion(list, fallbackList);
      if (list.length < 3) {
        const generalFallback = await fetchDailymotionQuery(simplified);
        mergeUniqueDailymotion(list, generalFallback);
      }
    }
  }

  return list.slice(0, 3).map((item) => ({
    id: item.id,
    platform: 'Dailymotion',
    title: item.title,
    channel: item['owner.screenname'] || 'Dailymotion',
    thumbnail: item.thumbnail_480_url || '',
    url: item.url || `https://www.dailymotion.com/video/${item.id}`,
    embedUrl: null,
    durationSeconds: typeof item.duration === 'number' ? item.duration : null
  }));
}

function buildSearchFallbackVideos(query) {
  const angles = [
    { suffix: 'recipe in hindi', label: 'Hindi Recipe Tutorial' },
    { suffix: 'easy step by step recipe', label: 'Step-by-Step Guide' },
    { suffix: 'quick homemade recipe', label: 'Quick Home Style' }
  ];
  return angles.map((angle, idx) => {
    const searchQuery = `${query} ${angle.suffix}`;
    return {
      id: `search-${idx + 1}`,
      platform: 'YouTube Search',
      title: `${query} — ${angle.label}`,
      channel: 'Search on YouTube',
      thumbnail: '',
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`,
      embedUrl: null,
      durationSeconds: null
    };
  });
}

app.get('/api/recipe-videos', async (req, res) => {
  const rawTitle = typeof req.query.title === 'string' ? req.query.title.trim() : '';
  const requestedSource = req.query.source === 'dailymotion' ? 'dailymotion' : 'youtube';

  if (!rawTitle) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a recipe title.'
    });
  }

  const cleanTitle = rawTitle.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
  if (!cleanTitle) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid recipe title.'
    });
  }
  const cacheKey = `${requestedSource}:${cleanTitle.toLowerCase()}`;
  const cached = getCachedVideos(cacheKey);
  if (cached) {
    return res.json({ success: true, ...cached });
  }

  const youtubeKey = process.env.YOUTUBE_API_KEY;
  const hasYouTubeKey = Boolean(youtubeKey && youtubeKey !== 'your_youtube_api_key_here');
  let videos = [];
  let mode = 'embed';

  if (requestedSource === 'youtube') {
    if (hasYouTubeKey) {
      try {
        videos = await fetchYouTubeVideos(cleanTitle, youtubeKey);
      } catch (err) {
        console.warn('YouTube video lookup failed:', err.message);
      }
    }

    if (videos.length === 0) {
      mode = 'search';
      videos = buildSearchFallbackVideos(cleanTitle);
    }
  } else {
    try {
      mode = 'link';
      videos = await fetchDailymotionVideos(cleanTitle);
    } catch (err) {
      console.warn('Dailymotion video lookup failed:', err.message);
    }

    if (videos.length === 0) {
      mode = 'search';
      videos = buildSearchFallbackVideos(cleanTitle);
    }
  }

  const payload = {
    source: requestedSource,
    mode,
    youtubeEmbedConfigured: hasYouTubeKey,
    videos
  };
  setCachedVideos(cacheKey, payload);
  return res.json({ success: true, ...payload });
});

app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    errorType: 'NOT_FOUND',
    message: 'API route not found.'
  });
});

app.use((req, res) => {
  res.status(404).type('text/plain').send('Page not found.');
});

app.listen(PORT, () => {
  console.log(`🍳 RecipeGen backend running on http://localhost:${PORT}`);
});
