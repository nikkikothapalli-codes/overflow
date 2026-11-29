// Sample nonprofits, needs and photos for the demo.
// Sample nonprofits placed around Austin, TX. Distances are computed from you (Harbor House).
export const MY_ORG = 'harbor';
export const CITY = 'Austin, TX';

export const ORGS = {
  harbor: { n: 'Harbor House Shelter', t: 'Family shelter', lat: 30.2626, lng: -97.7195, needs: [] },
  newroots: {
    n: 'New Roots Refugee Center', s: 'New Roots', t: 'Refugee resettlement', lat: 30.329, lng: -97.699,
    needs: ['coats for adults, nobody has winter clothes yet (14 families arriving next week)', 'diapers sizes 4-6 for toddlers', 'pots, pans and kitchen basics'],
  },
  northgate: {
    n: 'Northgate Youth Hub', s: 'Northgate', t: 'Teen drop-in center', lat: 30.224, lng: -97.77,
    needs: ['warm stuff for teens', 'hygiene kits', 'backpacks and school supplies'],
  },
  riverbend: {
    n: 'Riverbend Senior Center', s: 'Riverbend', t: 'Senior services', lat: 30.242, lng: -97.7,
    needs: ['larger-size coats and scarves for our winter warmth closet', 'canned goods for 70 weekly grocery boxes for homebound seniors', 'large-print books'],
  },
  eastside: {
    n: 'Eastside Neighbors Pantry', s: 'Eastside Pantry', t: 'Food pantry', lat: 30.283, lng: -97.706,
    needs: ['canned vegetables, any kind (shelves at 30%)', 'rice, beans, peanut butter', 'reusable grocery bags'],
  },
  kitchen: {
    n: 'Westfield Community Kitchen', s: 'Westfield Kitchen', t: 'Daily hot meals', lat: 30.268, lng: -97.743,
    needs: ['bread and fresh food we can use the same day (220 meals a day)', 'to-go containers'],
  },
  littlesteps: {
    n: 'Little Steps Family Center', s: 'Little Steps', t: 'Early childhood', lat: 30.295, lng: -97.766,
    needs: ['URGENT: size 1 diapers and infant formula, 9 newborns enrolled', 'board books', 'baby wipes'],
  },
  rescue: {
    n: 'Second Wind Animal Rescue', s: 'Second Wind', t: 'Animal rescue', lat: 30.308, lng: -97.748,
    needs: ['old towels and blankets, any condition', 'dog and cat food', 'newspaper'],
  },
  library: {
    n: 'Oak Park Literacy Project', s: 'Oak Park', t: 'Adult literacy', lat: 30.239, lng: -97.795,
    needs: ["children's and adult books", 'notebooks and pens'],
  },
};

// Straight-line distance in miles.
function miles(a, b) {
  const R = 3958.8, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
for (const o of Object.values(ORGS)) o.d = Math.round(miles(ORGS[MY_ORG], o) * 10) / 10;

// Free photos from Unsplash and Pexels. If one fails to load, the drawn version is shown instead.
// Credits are in public/samples/CREDITS.md.
const unsplash = (id) => `https://images.unsplash.com/${id}?w=900&q=70&auto=format&fit=crop`;
export const PHOTOS = {
  coats: 'https://images.pexels.com/photos/8581019/pexels-photo-8581019.jpeg?auto=compress&w=900', // RDNE Stock project, Pexels
  food: unsplash('photo-1599059813005-11265ba4b4ce'), // Joel Muniz, Unsplash
  baby: unsplash('photo-1695998575453-f155392a95ba'), // Šárka Hyková, Unsplash
};

export const orgsForAI = () =>
  Object.entries(ORGS)
    .filter(([id]) => id !== MY_ORG)
    .map(([id, o]) => ({ id, name: o.n, type: o.t, miles: o.d, needs: o.needs }));

export const DEFAULT_NEEDS = [
  { raw: 'twin sheets and blankets for our new rooms', tags: ['Bedding', 'Qty: about 40'], urgent: false },
  { raw: 'shampoo, deodorant, toothbrushes', tags: ['Hygiene', 'Adult'], urgent: true },
  { raw: 'bus passes or gas cards for job interviews', tags: ['Transportation'], urgent: false },
];

export const INCOMING = [
  { o: 'eastside', give: '40 hygiene kits (shampoo, soap, toothbrush)', why: 'Matches your need **"shampoo, deodorant, toothbrushes"**. They got 3x what they can hand out.', q: 40, lb: 60, s: null },
  { o: 'library', give: '25 twin blankets, new in packaging', why: 'Matches your need **"twin sheets and blankets"**. Left over from their winter drive.', q: 25, lb: 75, s: null },
];

// Backup tagger used if the AI call fails.
const RULES = [
  [/coat|jacket|warm|pajama|sweater|cloth|sock|shoe/, 'Clothing'],
  [/diaper|wipe|formula|baby/, 'Baby supplies'],
  [/food|can|snack|meal|rice|bread/, 'Food'],
  [/shampoo|soap|toothbr|deodor|hygien|pad|tampon/, 'Hygiene'],
  [/sheet|blanket|pillow|bed|towel/, 'Bedding'],
  [/book|school|backpack|pencil|notebook/, 'School supplies'],
  [/bus|gas|ride|transport/, 'Transportation'],
  [/laptop|computer|phone|tablet/, 'Tech'],
];
export function ruleTag(text) {
  const l = text.toLowerCase();
  const tags = RULES.filter(([r]) => r.test(l)).map(([, c]) => c);
  if (!tags.length) tags.push('Other');
  if (/kid|child|youth|teen|toddler/.test(l)) tags.push('Youth sizes');
  const n = l.match(/\d+/);
  if (n) tags.push('Qty: ' + n[0]);
  return { raw: text, tags, urgent: /urgent|asap|today|now|emergency/.test(l) };
}

// Sample photos (drawn in SVG) with pre-made results, so the demo works without a key.
const coatColors = ['#0b5d57', '#c2410c', '#334155', '#7c2d12', '#0f766e'];
export const ART = {
  coats:
    '<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="120" fill="var(--kraft)"/><rect x="10" y="18" width="180" height="5" rx="2" fill="#6b5537"/>' +
    coatColors
      .map((c, i) => {
        const x = 22 + i * 34;
        return `<path d="M${x + 14} 22v6" stroke="#6b5537" stroke-width="2"/><path d="M${x} 34l14-6 14 6v68h-28z" fill="${c}"/><path d="M${x + 14} 28v74" stroke="rgba(0,0,0,.25)" stroke-width="2"/><path d="M${x} 34l-6 40h6z" fill="${c}" opacity=".8"/><path d="M${x + 28} 34l6 40h-6z" fill="${c}" opacity=".8"/>`;
      })
      .join('') +
    '<rect x="0" y="104" width="200" height="16" fill="var(--kraft2)"/></svg>',
  food:
    '<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="120" fill="var(--kraft)"/><rect x="0" y="100" width="200" height="20" fill="var(--kraft2)"/>' +
    [[20, 62], [50, 62], [80, 62], [35, 24], [65, 24]]
      .map(([x, y], i) => `<rect x="${x}" y="${y}" width="28" height="38" rx="3" fill="${i % 2 ? '#b91c1c' : '#d97706'}"/><rect x="${x}" y="${y + 12}" width="28" height="14" fill="#fff" opacity=".85"/><ellipse cx="${x + 14}" cy="${y}" rx="14" ry="3" fill="#cbd5e1"/>`)
      .join('') +
    '<rect x="118" y="40" width="34" height="60" rx="2" fill="#f59e0b"/><rect x="122" y="50" width="26" height="16" fill="#fff" opacity=".85"/><rect x="156" y="52" width="30" height="48" rx="2" fill="#ea580c"/><ellipse cx="150" cy="30" rx="22" ry="10" fill="#d6a15c"/><ellipse cx="150" cy="27" rx="18" ry="6" fill="#e8bb7a"/></svg>',
  baby:
    '<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="120" fill="var(--kraft)"/><rect x="0" y="100" width="200" height="20" fill="var(--kraft2)"/><rect x="14" y="44" width="56" height="56" rx="4" fill="#38bdf8"/><rect x="14" y="44" width="56" height="12" fill="#0ea5e9"/><circle cx="42" cy="76" r="11" fill="#fff" opacity=".9"/><rect x="76" y="30" width="56" height="70" rx="4" fill="#a78bfa"/><rect x="76" y="30" width="56" height="12" fill="#8b5cf6"/><circle cx="104" cy="70" r="12" fill="#fff" opacity=".9"/>' +
    [0, 1, 2].map((i) => `<rect x="${140 + i * 18}" y="66" width="15" height="34" rx="3" fill="#fde68a"/><rect x="${140 + i * 18}" y="62" width="15" height="7" rx="2" fill="#94a3b8"/>`).join('') +
    '</svg>',
};

export const SAMPLES = {
  coats: {
    label: 'Clothing drive leftovers',
    items: [
      { name: 'Adult winter coats', meta: 'Sizes M–XXL · good condition', q: 112, u: '' },
      { name: 'Youth winter coats', meta: 'Sizes 8–14 · like new', q: 38, u: '' },
      { name: 'Gloves, hats & scarves', meta: 'Mixed · bagged', q: 25, u: ' bags' },
      { name: 'Damaged coats', meta: 'Torn zippers, stains', q: 9, u: '', f: ['grey', 'Not donatable · goes to textile recycling'] },
    ],
    m: [
      { o: 'newroots', give: '60 adult winter coats', q: 60, lb: 180, sc: 97, why: '**14 newly arrived families** move in next week. Their need says "coats for adults, nobody has winter clothes yet."' },
      { o: 'northgate', give: '38 youth coats + 10 bags of gloves & hats', q: 48, lb: 86, sc: 94, why: 'They asked for **"warm stuff for teens"**. All 38 of your youth coats are in their size range.' },
      { o: 'riverbend', give: '30 adult coats + 15 bags of gloves & scarves', q: 45, lb: 105, sc: 88, why: 'Runs a **winter warmth closet** for seniors and is short on larger sizes and scarves.' },
    ],
    left: '22 adult coats are held for the next match. The 9 damaged coats go to Second Wind Animal Rescue, which takes worn fabric for bedding.',
  },
  food: {
    label: 'Food drive surplus',
    items: [
      { name: 'Fresh dinner rolls', meta: 'Baked yesterday', q: 18, u: ' dozen', f: ['hot', 'Use within 2 days · matched first'] },
      { name: 'Canned corn', meta: '15 oz · best by Aug 2028', q: 240, u: '' },
      { name: 'Canned cranberry sauce', meta: '14 oz · best by Mar 2027', q: 96, u: '' },
      { name: 'Boxed stuffing mix', meta: '6 oz · best by Jan 2027', q: 60, u: '' },
    ],
    m: [
      { o: 'kitchen', give: '18 dozen dinner rolls', q: 216, lb: 27, sc: 98, why: 'Serves **220 hot meals a day** and can use bread today. The rolls are perishable, so they were matched first.' },
      { o: 'eastside', give: '160 cans of corn + 60 boxes of stuffing', q: 220, lb: 184, sc: 93, why: 'Their shelves are at **30% of normal**. They listed "canned vegetables, any kind."' },
      { o: 'riverbend', give: '80 cans of corn + 96 cans of cranberry sauce', q: 176, lb: 176, sc: 85, why: 'Packs **70 grocery boxes a week** for homebound seniors and asked for canned goods.' },
    ],
    left: 'Everything found a home.',
  },
  baby: {
    label: 'Baby supply donations',
    items: [
      { name: 'Diapers, size 1', meta: 'Sealed packs', q: 14, u: ' packs' },
      { name: 'Diapers, size 5', meta: 'Sealed packs', q: 22, u: ' packs' },
      { name: 'Infant formula', meta: 'Sealed cans · exp Feb 2027', q: 30, u: ' cans' },
      { name: 'Car seats', meta: 'Manufacture dates not visible in photo', q: 3, u: '', f: ['warn', 'Check the expiration label before giving'] },
    ],
    m: [
      { o: 'littlesteps', give: '14 packs of size 1 diapers + 30 cans of formula', q: 44, lb: 82, sc: 96, why: 'Has **9 newborns enrolled** and marked "size 1 diapers, formula" as urgent.' },
      { o: 'newroots', give: '22 packs of size 5 diapers', q: 22, lb: 66, sc: 90, why: 'Arriving families have **toddlers**. Their need asks for sizes 4–6.' },
    ],
    left: 'The 3 car seats are held until someone checks their expiration dates.',
  },
};
