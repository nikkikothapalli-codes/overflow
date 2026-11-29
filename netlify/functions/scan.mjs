// POST /api/scan  { image: { mimeType, data(base64) } }
// Turns one photo of donations into a structured item list.
import { gemini, json, readJson, CATEGORIES } from '../lib/gemini.mjs';

const schema = {
  type: 'OBJECT',
  properties: {
    label: { type: 'STRING', description: 'Short title for the pile, e.g. "Coat drive leftovers"' },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          qty: { type: 'INTEGER' },
          unit: { type: 'STRING', description: 'e.g. "packs", "cans", "bags", or "" for single items' },
          meta: { type: 'STRING', description: 'Sizes, condition, best-by date, in one short line' },
          category: { type: 'STRING', enum: CATEGORIES },
          lbsEach: { type: 'NUMBER', description: 'Estimated weight of one unit in pounds' },
          flag: { type: 'STRING', enum: ['none', 'perishable', 'not_donatable', 'safety_check'] },
          flagNote: { type: 'STRING', description: 'Why it is flagged, under 10 words. Empty if flag is none.' },
        },
        required: ['name', 'qty', 'unit', 'meta', 'category', 'lbsEach', 'flag', 'flagNote'],
      },
    },
  },
  required: ['label', 'items'],
};

const prompt = `You help small nonprofits pass extra donations to other nonprofits.
Look at this photo of donated goods and list what is there.

Rules:
- Group identical things into one item with a count. Estimate counts you can't see exactly (a full box, a stacked pile) and keep it realistic.
- Split items that need different homes, like adult vs. youth sizes or fresh vs. canned food.
- In "meta" put sizes, condition, and any visible best-by or expiration date.
- flag = "perishable" for fresh food or anything expiring within 7 days.
- flag = "not_donatable" for damaged, stained, opened or expired items.
- flag = "safety_check" for car seats, cribs, helmets, medicine, or anything that needs a date or recall check.
- If the photo shows no donations at all, return an empty items list.
- Maximum 8 items.`;

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  const body = await readJson(req);
  const image = body?.image;
  if (!image?.data || !image?.mimeType) return json({ error: 'Send a photo.' }, 400);
  if (image.data.length > 5_000_000) return json({ error: 'That photo is too large. Try a smaller one.' }, 413);

  try {
    const out = await gemini({ prompt, image, schema });
    const items = (out.items || [])
      .filter((i) => i && i.name && i.qty > 0)
      .slice(0, 8)
      .map((i) => ({
        ...i,
        category: CATEGORIES.includes(i.category) ? i.category : 'Other',
        lbsEach: Math.max(0, Number(i.lbsEach) || 1),
      }));
    return json({ label: out.label || 'Your donations', items });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
};

export const config = { path: '/api/scan' };
