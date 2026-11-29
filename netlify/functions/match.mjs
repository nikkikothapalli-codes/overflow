// POST /api/match  { items: [...], orgs: [{ id, name, type, miles, needs: [string] }] }
// Splits a pile of surplus across nearby nonprofits whose needs fit.
import { gemini, json, readJson } from '../lib/gemini.mjs';

const schema = {
  type: 'OBJECT',
  properties: {
    matches: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          orgId: { type: 'STRING' },
          give: { type: 'STRING', description: 'What this org gets, e.g. "38 youth coats + 10 bags of gloves"' },
          qty: { type: 'INTEGER', description: 'Total units this org gets' },
          lbs: { type: 'NUMBER', description: 'Estimated total pounds this org gets' },
          score: { type: 'INTEGER', description: 'Fit from 0 to 100' },
          why: {
            type: 'STRING',
            description: 'One sentence on why this org fits. Wrap the key phrase from their need in **double asterisks**.',
          },
        },
        required: ['orgId', 'give', 'qty', 'lbs', 'score', 'why'],
      },
    },
    leftover: { type: 'STRING', description: 'One sentence on anything not placed, or "Everything found a home."' },
  },
  required: ['matches', 'leftover'],
};

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);
  const body = await readJson(req);
  const items = Array.isArray(body?.items) ? body.items.slice(0, 12) : [];
  const orgs = Array.isArray(body?.orgs) ? body.orgs.slice(0, 30) : [];
  if (!items.length) return json({ matches: [], leftover: 'Nothing donatable to place.' });
  if (!orgs.length) return json({ error: 'No nonprofits to match with.' }, 400);

  const prompt = `You route surplus donations between nonprofits.

SURPLUS (from the nonprofit giving it away):
${JSON.stringify(items, null, 1)}

NEARBY NONPROFITS AND THEIR NEEDS (in their own words):
${JSON.stringify(orgs, null, 1)}

Rules:
- Only match an item to an org whose needs actually fit it. Read needs loosely: "warm stuff for teens" fits youth coats.
- Split big piles across several orgs so no one gets more than they can use. Never give out more than the surplus has.
- Perishable items go first, to the closest org that can use them quickly.
- Prefer closer orgs when fit is similar. Urgent needs score higher.
- Never match items flagged not_donatable. Items flagged safety_check go nowhere until checked; mention them in leftover.
- Return 1 to 4 matches, best first. Use only orgId values from the list.`;

  try {
    const out = await gemini({ prompt, schema });
    const ids = new Set(orgs.map((o) => o.id));
    const seen = new Set();
    const matches = (out.matches || [])
      .filter((m) => ids.has(m.orgId) && !seen.has(m.orgId) && seen.add(m.orgId))
      .map((m) => ({
        ...m,
        score: Math.max(0, Math.min(100, Math.round(m.score))),
        qty: Math.max(0, Math.round(m.qty)),
        lbs: Math.max(0, Math.round(m.lbs)),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
    return json({ matches, leftover: out.leftover || '' });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
};

export const config = { path: '/api/match' };
