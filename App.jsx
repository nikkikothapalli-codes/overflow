import { useEffect, useRef, useState } from 'react';
import { ORGS, SAMPLES, ART, PHOTOS, CITY, DEFAULT_NEEDS, INCOMING, orgsForAI, ruleTag } from './data.js';
import { scanPhoto, findMatches, tagNeed, fileToJpeg } from './api.js';
import OrgMap from './OrgMap.jsx';

const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function load(key, fallback) {
  try {
    const v = localStorage.getItem('overflow:' + key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem('overflow:' + key, JSON.stringify(value));
  } catch {}
}

// Renders **bold** markers from match reasons.
function Bold({ text }) {
  return String(text || '')
    .split('**')
    .map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}

const FLAG_CLASS = { perishable: 'hot', not_donatable: 'grey', safety_check: 'warn' };
const FLAG_TEXT = {
  perishable: 'Perishable · matched first',
  not_donatable: 'Not donatable · goes to recycling',
  safety_check: 'Needs a safety check before giving',
};
const STEPS = ['Spotting items', 'Counting and reading sizes', 'Checking dates and condition', 'Matching to nearby needs'];

// Shows the real sample photo, or the drawn version if the photo file is missing.
function SamplePic({ k }) {
  const [ok, setOk] = useState(true);
  return ok ? (
    <img className="photo" src={PHOTOS[k]} alt={SAMPLES[k].label} onError={() => setOk(false)} />
  ) : (
    <span className="art" dangerouslySetInnerHTML={{ __html: ART[k] }} />
  );
}

// Converts the AI's item format into the one the UI uses.
const toItem = (i) => ({
  name: i.name,
  q: i.qty,
  u: i.unit ? ' ' + i.unit : '',
  meta: i.meta,
  f: i.flag && i.flag !== 'none' ? [FLAG_CLASS[i.flag], i.flagNote || FLAG_TEXT[i.flag]] : null,
  raw: i,
});
const toMatch = (m) => ({ o: m.orgId, give: m.give, q: m.qty, lb: m.lbs, sc: m.score, why: m.why });

export default function App() {
  const [tab, setTab] = useState('give');
  const [impact, setImpact] = useState(() => load('impact', { items: 1284, lb: 3960 }));
  const [needs, setNeeds] = useState(() => load('needs', DEFAULT_NEEDS));
  const [incoming, setIncoming] = useState(() => load('incoming', INCOMING));

  useEffect(() => save('impact', impact), [impact]);
  useEffect(() => save('needs', needs), [needs]);
  useEffect(() => save('incoming', incoming), [incoming]);

  const bump = (q, lb) => setImpact((i) => ({ items: i.items + (q || 0), lb: Math.round(i.lb + (lb || 0)) }));
  const openOffers = incoming.filter((x) => !x.s).length;

  return (
    <>
      <header className="top">
        <div className="toprow">
          <div className="logo">
            <img className="badge" src="/logo-icon.png" width="40" height="40" alt="Overflow logo" />
            <span>
              Overflow <small>Nonprofits helping nonprofits.</small>
            </span>
          </div>
          <div className="who">Signed in as {ORGS.harbor.n}</div>
        </div>
        <div className="impact" aria-live="polite">
          <span><b>{fmt(impact.items)}</b>items rerouted near you this month</span>
          <span><b>{fmt(impact.lb)} lb</b>kept out of storage and landfill</span>
          <span><b>{Object.keys(ORGS).length}</b>nonprofits sharing</span>
        </div>
        <div className="tabs" role="tablist">
          {[
            ['give', 'Give surplus'],
            ['needs', 'Our needs'],
            ['in', 'Incoming offers'],
          ].map(([id, label]) => (
            <button key={id} className="tab" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {label}
              {id === 'in' && openOffers > 0 && <span className="ct">{openOffers}</span>}
            </button>
          ))}
        </div>
      </header>

      <main>
        <div hidden={tab !== 'give'}><Give bump={bump} /></div>
        <div hidden={tab !== 'needs'}><Needs needs={needs} setNeeds={setNeeds} /></div>
        <div hidden={tab !== 'in'}><Incoming list={incoming} setList={setIncoming} bump={bump} /></div>
      </main>

      <HowItWorks />
    </>
  );
}

function Give({ bump }) {
  const [s, setS] = useState({ step: 'pick' });
  const [sent, setSent] = useState({});
  const run = useRef(0);

  const reset = () => {
    run.current++;
    setS({ step: 'pick' });
    setSent({});
  };

  async function pickSample(key) {
    const id = ++run.current;
    const smp = SAMPLES[key];
    setSent({});
    setS({ step: 'scan', label: smp.label, art: key, idx: 0 });
    for (let i = 1; i <= STEPS.length; i++) {
      await wait(reduceMotion() ? 150 : 520);
      if (run.current !== id) return;
      setS((p) => ({ ...p, idx: i }));
    }
    setS({ step: 'done', label: smp.label, items: smp.items, matches: smp.m, left: smp.left, live: false });
  }

  async function upload(file) {
    if (!file) return;
    const id = ++run.current;
    setSent({});
    let img;
    try {
      img = await fileToJpeg(file);
    } catch {
      setS({ step: 'error', error: "Couldn't read that image. Try a JPG or PNG (iPhone HEIC photos may not open in every browser)." });
      return;
    }
    setS({ step: 'scan', label: 'Your photo', preview: img.preview, idx: 0 });
    const t = setTimeout(() => run.current === id && setS((p) => (p.step === 'scan' ? { ...p, idx: 1 } : p)), 900);
    try {
      const scan = await scanPhoto({ mimeType: img.mimeType, data: img.data });
      clearTimeout(t);
      if (run.current !== id) return;
      const items = scan.items.map(toItem);
      setS((p) => ({ ...p, label: scan.label, idx: 3 }));
      const usable = scan.items.filter((i) => i.flag !== 'not_donatable');
      const res = usable.length ? await findMatches(usable, orgsForAI()) : { matches: [], leftover: 'Nothing here can be passed on.' };
      if (run.current !== id) return;
      setS({ step: 'done', label: scan.label, preview: img.preview, items, matches: res.matches.map(toMatch), left: res.leftover, live: true });
    } catch (e) {
      clearTimeout(t);
      if (run.current !== id) return;
      setS({ step: 'error', error: e.message, preview: img.preview });
    }
  }

  function offer(i) {
    if (sent[i]) return;
    setSent((p) => ({ ...p, [i]: 'wait' }));
    const m = s.matches[i];
    setTimeout(() => {
      setSent((p) => ({ ...p, [i]: 'ok' }));
      bump(m.q, m.lb);
    }, reduceMotion() ? 200 : 1400);
  }

  const hits = s.step === 'done' ? s.matches.map((m) => m.o) : [];

  return (
    <section className="grid">
      <div className="card">
        {s.step === 'pick' && (
          <>
            <h2>Got too much of something?</h2>
            <p className="sub">Take one photo of your extra donations. Overflow figures out what's there and finds nonprofits nearby that need it.</p>
            <div className="samples">
              {Object.keys(SAMPLES).map((k) => (
                <button key={k} className="sample" onClick={() => pickSample(k)}>
                  <SamplePic k={k} />
                  <span className="lab">{SAMPLES[k].label}</span>
                </button>
              ))}
            </div>
            <label className="drop">
              Upload a real photo for a live AI scan
              <input type="file" accept="image/*" onChange={(e) => upload(e.target.files[0])} />
            </label>
            <p className="ai">The three samples use pre-made results. Uploaded photos are read by Gemini.</p>
          </>
        )}

        {s.step === 'scan' && (
          <>
            <h2>Reading your photo</h2>
            <p className="sub">{s.label}</p>
            <div className="scan">
              {s.preview ? <img className="photo" src={s.preview} alt="Your photo" /> : <SamplePic k={s.art} />}
              <div className="beam" />
            </div>
            <ul className="steps">
              {STEPS.map((t, j) => (
                <li key={t} className={j < s.idx ? 'ok' : j === s.idx ? 'on' : ''}>{t}</li>
              ))}
            </ul>
          </>
        )}

        {s.step === 'done' && (
          <>
            <h2>Here's what we found</h2>
            <p className="sub">
              {s.label} · {s.items.length} kinds of items {s.live && <span className="live">Live AI scan</span>}
            </p>
            {s.items.length ? (
              <ul className="items">
                {s.items.map((i, k) => (
                  <li key={k}>
                    <span className="nm">{i.name}</span>
                    <span className="q">{fmt(i.q)}{i.u}</span>
                    <span className="mt">{i.meta}</span>
                    {i.f && <span className={'flag ' + i.f[0]}>{i.f[1]}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">No donations spotted in this photo. Try one that shows the items clearly.</p>
            )}
            <div className="row">
              <button className="btn ghost" onClick={reset}>Scan another photo</button>
              <span className="ai">Counts are AI estimates. Staff check them before offering.</span>
            </div>
          </>
        )}

        {s.step === 'error' && (
          <>
            <h2>That scan didn't work</h2>
            <p className="sub">{s.error}</p>
            <div className="row">
              <button className="btn" onClick={reset}>Try again</button>
              <button className="btn ghost" onClick={() => pickSample('coats')}>Use a sample instead</button>
            </div>
          </>
        )}
      </div>

      <div className="card">
        <h2>Who needs it nearby</h2>
        <p className="sub">
          {s.step === 'done' ? `${s.matches.length} nonprofit${s.matches.length === 1 ? '' : 's'} matched, best fit first.` : `Nonprofits within 5 miles in ${CITY} that share their needs on Overflow. Tap a pin to see what they need.`}
        </p>
        <OrgMap hits={hits} />
        {s.step !== 'done' ? (
          <p className="empty">{s.step === 'scan' ? 'Finding matches…' : 'Scan a photo to see who could use it.'}</p>
        ) : (
          <>
            <div className="matches">
              {s.matches.map((m, i) => {
                const o = ORGS[m.o];
                const st = sent[i];
                return (
                  <article className="m" key={m.o}>
                    <div className="hd">
                      <div>
                        <h3>{o.n}</h3>
                        <div className="ty">{o.t} · {o.d} mi away</div>
                      </div>
                      <div className="score">{m.sc}% <small>match</small></div>
                    </div>
                    <p className="give">Gets {m.give}</p>
                    <p className="why"><Bold text={m.why} /></p>
                    <button className={'btn' + (st ? ' done' : '')} disabled={!!st} onClick={() => offer(i)}>
                      {st === 'ok' ? 'Accepted · pickup Sat 10:00 AM' : st === 'wait' ? 'Offer sent, waiting…' : 'Offer to ' + o.s}
                    </button>
                  </article>
                );
              })}
            </div>
            {s.left && <p className="left">{s.left}</p>}
          </>
        )}
      </div>
    </section>
  );
}

function Needs({ needs, setNeeds }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function add(e) {
    e.preventDefault();
    const v = text.trim();
    if (!v || busy) return;
    setBusy(true);
    let need;
    try {
      const r = await tagNeed(v);
      need = { raw: v, tags: [...r.categories, ...r.details], urgent: r.urgent };
    } catch {
      need = ruleTag(v); // works without a key
    }
    setNeeds((n) => [need, ...n]);
    setText('');
    setBusy(false);
  }

  return (
    <section className="card">
      <h2>What {ORGS.harbor.n} needs</h2>
      <p className="sub">Write it the way you'd say it. Overflow sorts it into categories so other nonprofits' extra donations can find you.</p>
      <ul className="needs">
        {needs.length === 0 && <li className="empty">No needs listed yet.</li>}
        {needs.map((n, i) => (
          <li key={n.raw + i}>
            <span className="raw">"{n.raw}"</span>
            <button className="btn ghost" aria-label={'Remove ' + n.raw} onClick={() => setNeeds((all) => all.filter((_, j) => j !== i))}>Remove</button>
            <span className="tags">
              {n.tags.map((t) => <span className="tag" key={t}>{t}</span>)}
              {n.urgent && <span className="tag u">Urgent</span>}
            </span>
          </li>
        ))}
      </ul>
      <label className="lb" htmlFor="needIn">Add a need</label>
      <form className="field" onSubmit={add}>
        <input id="needIn" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. warm pajamas for 20 kids, urgent" autoComplete="off" />
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Sorting…' : 'Add need'}</button>
      </form>
    </section>
  );
}

function Incoming({ list, setList, bump }) {
  const decide = (i, val) => {
    setList((all) => all.map((x, j) => (j === i ? { ...x, s: val } : x)));
    if (val === 'ok') bump(list[i].q, list[i].lb);
  };
  return (
    <section className="card">
      <h2>Offers for {ORGS.harbor.n}</h2>
      <p className="sub">Other nonprofits' extra donations that matched your needs.</p>
      <div className="matches">
        {list.map((x, i) => {
          const o = ORGS[x.o];
          return (
            <article className="m" key={x.o + i}>
              <div className="hd">
                <div>
                  <h3>{o.n}</h3>
                  <div className="ty">{o.t} · {o.d} mi away</div>
                </div>
              </div>
              <p className="give">Offers {x.give}</p>
              <p className="why"><Bold text={x.why} /></p>
              {x.s ? (
                <button className="btn done" disabled>{x.s === 'ok' ? 'Accepted · drop-off Mon 2:00 PM' : 'Declined'}</button>
              ) : (
                <div className="row">
                  <button className="btn" onClick={() => decide(i, 'ok')}>Accept</button>
                  <button className="btn ghost" onClick={() => decide(i, 'no')}>Decline</button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

const STATIONS = [
  ['Snap', 'Staff take one photo of the pile. No spreadsheet, no typing out 300 items.', 'M3 7h18v13H3zM8 7l2-3h4l2 3M12 10a3.5 3.5 0 110 7 3.5 3.5 0 010-7z'],
  ['Understand', 'Gemini lists each item with count, size, condition and expiry date, and flags anything unsafe.', 'M4 6h16M4 12h10M4 18h7M18 13a3 3 0 110 6 3 3 0 010-6zM20.5 18.5L22 20'],
  ['Match', 'It reads other orgs’ needs in plain words ("warm stuff for teens" means youth coats) and ranks them by fit, distance and urgency.', 'M6 9a3 3 0 110 6 3 3 0 010-6zM18 3a3 3 0 110 6 3 3 0 010-6zM18 15a3 3 0 110 6 3 3 0 010-6zM9 11l6-4M9 13l6 4'],
  ['Route', 'Perishables go first. It splits the pile so nobody gets 300 coats, and explains every match.', 'M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11zM12 7.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5z'],
  ['Count', 'Every handoff adds up into pounds saved and items reused, ready to paste into a grant report.', 'M4 20V10M10 20V4M16 20v-7M22 20H2'],
];

function HowItWorks() {
  return (
    <section className="how">
      <div className="howin">
        <h2>How Overflow uses AI to move a box from one nonprofit to the next</h2>
        <div className="route">
          {STATIONS.map(([t, p, d]) => (
            <div className="st" key={t}>
              <div className="dot"><svg viewBox="0 0 24 24"><path d={d} /></svg></div>
              <h3>{t}</h3>
              <p>{p}</p>
            </div>
          ))}
        </div>
        <p className="note">Nonprofits and needs shown are sample data for the demo.</p>
      </div>
    </section>
  );
}
