// Shared helper for calling Gemini from Netlify Functions.
// The API key stays on the server, so it never shows up in the browser.

export const CATEGORIES = [
  'Clothing',
  'Food',
  'Baby supplies',
  'Hygiene',
  'Bedding',
  'School supplies',
  'Household',
  'Tech',
  'Toys & books',
  'Pet supplies',
  'Medical supplies',
  'Transportation',
  'Other',
];

// Models to try, newest first. Google retires old models, so if one is gone (404) we try the next.
const MODELS = [process.env.GEMINI_MODEL, 'gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemini-3.8-flash'].filter(Boolean);

export async function gemini({ prompt, image, schema }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set. Add it in Netlify: Project configuration > Environment variables.');

  const parts = [];
  if (image) parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
  parts.push({ text: prompt });
  const body = JSON.stringify({
    contents: [{ role: 'user', parts }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: schema },
  });

  let lastError = '';
  const deadline = Date.now() + 24000; // stay under the function time limit
  for (const model of [...new Set(MODELS)]) {
    if (Date.now() > deadline) break;
    // Up to 2 tries per model: a busy model (503/429) often answers a second later.
    for (let attempt = 0; attempt < 2; attempt++) {
      if (Date.now() > deadline) break;
      // A stuck model gets 9 seconds, then we move on.
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), Math.min(9000, Math.max(1000, deadline - Date.now())));
      let res;
      try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body,
          signal: ctl.signal,
        });
      } catch (e) {
        clearTimeout(timer);
        lastError = `Model ${model} took too long.`;
        break; // timed out: try the next model
      }
      clearTimeout(timer);
      if (res.status === 404) {
        lastError = `Model ${model} is not available.`;
        break; // retired or unknown model: try the next one
      }
      if (res.status === 503 || res.status === 429) {
        lastError = `Model ${model} is busy right now.`;
        if (attempt === 0) await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Gemini error ${res.status}: ${text.slice(0, 300)}`);
      }
      const data = await res.json();
      const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
      if (!text) throw new Error('Gemini returned an empty answer. Try another photo.');
      return JSON.parse(text);
    }
  }
  throw new Error(`The AI is busy or unavailable right now. ${lastError} Try again in a minute.`);
}

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function readJson(req) {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
