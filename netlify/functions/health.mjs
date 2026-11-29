// GET /api/health
// Lists the Gemini "flash" models this API key can use and times a tiny test call on a few of them.
// Returns only model names and timings, never the key.
import { json } from '../lib/gemini.mjs';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

async function ping(model, key) {
  const t0 = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const res = await fetch(`${BASE}/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Reply with the word ok.' }] }] }),
      signal: ctl.signal,
    });
    return { model, status: res.status, ms: Date.now() - t0 };
  } catch {
    return { model, status: 'timeout', ms: Date.now() - t0 };
  } finally {
    clearTimeout(timer);
  }
}

export default async () => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return json({ keySet: false });
  const list = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
  const data = await list.json().catch(() => ({}));
  const models = (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => m.name.replace('models/', ''))
    .filter((n) => n.includes('flash'));
  const tryThese = [...new Set(['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-flash-lite-latest', ...models])].slice(0, 6);
  const pings = await Promise.all(tryThese.map((m) => ping(m, key)));
  return json({ keySet: true, listStatus: list.status, flashModels: models, pings });
};

export const config = { path: '/api/health' };
