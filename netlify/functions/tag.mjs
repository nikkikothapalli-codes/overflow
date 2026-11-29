// POST /api/tag  { text }
// Turns a need written in plain words into categories other orgs' surplus can match.
import { gemini, json, readJson, CATEGORIES } from '../lib/gemini.mjs';

const schema = {
  type: 'OBJECT',
  properties: {
    categories: { type: 'ARRAY', items: { type: 'STRING', enum: CATEGORIES } },
    details: {
      type: 'ARRAY',
      items: { type: 'STRING' },
      description: 'Up to 3 short tags like "Youth sizes", "Qty: about 20", "Sealed only"',
    },
    urgent: { type: 'BOOLEAN' },
  },
  required: ['categories', 'details', 'urgent'],
};

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  const body = await readJson(req);
  const text = String(body?.text || '').slice(0, 300).trim();
  if (!text) return json({ error: 'Write a need first.' }, 400);

  const prompt = `A nonprofit wrote this need: "${text}"
Sort it into 1 or 2 categories, add up to 3 short detail tags (sizes, quantity, condition), and mark urgent only if they said it is urgent or time-sensitive.`;

  try {
    const out = await gemini({ prompt, schema });
    return json({
      categories: (out.categories || []).filter((c) => CATEGORIES.includes(c)).slice(0, 2),
      details: (out.details || []).slice(0, 3),
      urgent: !!out.urgent,
    });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
};

export const config = { path: '/api/tag' };
