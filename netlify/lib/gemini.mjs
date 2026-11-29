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

export async function gemini({ prompt, image, schema }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set. Add it in Netlify: Site configuration > Environment variables.');
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  const parts = [];
  if (image) parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
  parts.push({ text: prompt });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      }),
    }
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini error ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  if (!text) throw new Error('Gemini returned an empty answer. Try another photo.');
  return JSON.parse(text);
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
