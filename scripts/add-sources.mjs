// Merges the hosts from freevps.surge.sh (data/raw/freevps.json) and the student
// offers from studentoffers.pages.dev + studentoffers-app.pages.dev
// (data/raw/studentoffers*.json) into data/deals.json. Safe to re-run: ids that
// already exist are skipped. Parse the sources first with scripts/scrape/extra_sources.py.
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = async p => JSON.parse(await readFile(new URL(p, root), 'utf8'));
const data = await read('data/deals.json');
const hosts = await read('data/raw/freevps.json');
const so = await read('data/raw/studentoffers.json');
const soApp = await read('data/raw/studentoffers-app.json');
const TODAY = '2026-12-11';

const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');
const slug = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const ids = new Set(data.deals.map(d => d.id));
const known = new Set(data.deals.flatMap(d => [norm(d.brand), norm(d.name)]));
const uniq = base => { let id = base, i = 2; while (ids.has(id)) id = `${base}-${i++}`; ids.add(id); return id; };
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const lighten = hex => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#C9D2FF';
  const n = parseInt(m[1], 16), mix = c => Math.round(c + (255 - c) * 0.6);
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(c => mix(c).toString(16).padStart(2, '0')).join('').toUpperCase();
};
const added = [];

// ── Servers category ────────────────────────────────────────────
if (!data.cats.some(c => c.id === 'server')) {
  const at = data.cats.findIndex(c => c.id === 'stack') + 1;
  data.cats.splice(at, 0, { id: 'server', label: 'Free Servers', short: 'Servers', blurb: 'Free VPS, dev boxes, containers and bot or game servers.', slug: 'servers' });
}
const SERVER = {
  'Oracle Cloud Always Free': { existing: 'oracle-always-free' },
  'Cloudflare Workers': { skip: true }, // already listed as cloudflare-free
  'Google Cloud e2-micro': { v: '1 VM', n: 'e2-micro, always free', icon: 'googlecloud', c: '#4285F4' },
  'InstaBox': { v: '8 GiB', n: '4 vCPU dev box', c: '#111827' },
  'GitHub Codespaces': { v: '120 h', n: 'per month', icon: 'github', c: '#181717', id: 'codespaces-free' },
  'Google Cloud Shell': { v: '50 h', n: 'per week', icon: 'googlecloud', c: '#34A853' },
  'Fly.io': { v: '$5/mo', n: 'usage on the free plan', icon: 'flydotio', c: '#7B3BE2' },
  'Render': { v: '750 h', n: 'instance hours / month', icon: 'render', c: '#000000' },
  'Koyeb': { v: '512 MB', n: '1 free instance', icon: 'koyeb', c: '#121212' },
  'Railway': { v: '$1/mo', n: 'free usage, no card', icon: 'railway', c: '#0B0D0E' },
  'Back4App Containers': { v: '256 MB', n: 'free container', c: '#208AEC' },
  'Northflank Sandbox': { v: '$20/mo', n: 'of resources, no sleep', c: '#00C3A5' },
  'Wasmer Edge': { v: '150 GB', n: 'bandwidth / month', icon: 'wasmer', c: '#4F46E5' },
  'Serv00': { v: '3 GB', n: 'SSD + SSH shell', c: '#E11D48' },
  'alwaysdata Free': { v: '1 GB', n: 'SSD, free for life', c: '#2563EB' },
  'Vortexa Cloud': { v: '256 MB', n: 'Discord bot plan', c: '#7C3AED' },
  'Weirdhost': { v: '4 GB', n: 'Minecraft or bot server', c: '#F59E0B' },
  'HidenCloud Free': { v: '3 GB', n: 'RAM, renew weekly', c: '#0EA5E9' },
  'HN Hosting': { v: '2 GB', n: 'RAM, no end date', c: '#10B981' },
  'MCServerHost': { v: '4 GB', n: 'Minecraft server', c: '#16A34A' },
  'FreeMCHost': { v: '3 plans', n: 'Minecraft, no card', c: '#65A30D' }
};
const TYPE = { vps: 'VPS', dev: 'Dev box', apps: 'Apps & containers', shell: 'Web & shell', bots: 'Bots & game servers' };
for (const h of hosts) {
  const m = SERVER[h.name] || {};
  if (m.skip) continue;
  if (m.existing) { const d = data.deals.find(x => x.id === m.existing); if (d) d.cat = 'server'; continue; }
  const id = m.id || slug(h.name.replace(/\b(free|always free)\b/gi, '')) + '-free';
  if (ids.has(id)) continue;
  ids.add(id);
  const card = h.card === 'yes' ? true : h.card === 'no' ? false : null;
  const brand = h.name.replace(/\s+(Free|Sandbox|Containers|Always Free)$/i, '');
  added.push({
    id, name: h.name, brand, cat: 'server', kind: 'free',
    value: m.v || 'Free', valueNote: m.n || TYPE[h.type] || '', usd: 0,
    pitch: clip(h.blurb, 140),
    details: clip(`${h.blurb} ${h.catch ? 'Catch: ' + h.catch : ''}`, 600),
    perks: Object.values(h.specs).slice(0, 3).map(s => clip(s, 38)),
    specs: h.specs,
    steps: h.steps.filter(Boolean).slice(0, 5).map(s => clip(s, 180)),
    url: h.url, code: null, card, expires: null,
    src: null, srcUrl: null,
    hot: ['Google Cloud e2-micro', 'Railway', 'GitHub Codespaces', 'Render'].includes(h.name),
    isNew: true,
    tags: ['servers', TYPE[h.type]?.toLowerCase(), card === false ? 'no-card' : null].filter(Boolean),
    color: m.c, color2: lighten(m.c), icon: m.icon || null,
    mono: brand.replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(),
    added: TODAY
  });
}

// ── Student offers ──────────────────────────────────────────────
const KEEP = new Set(['AI & Machine Learning', 'Cloud & Hosting', 'Development Tools', 'Security & Privacy', 'Design & Creative', 'Productivity', 'Learning & Education', 'Science & Research']);
const priced = text => {
  const t = String(text);
  const pct = /(\d{1,3})\s?%\s*off/i.exec(t) || /(?:save|up to)\s+(\d{1,3})\s?%/i.exec(t);
  const usd = /\$\s?([\d,]+(?:\.\d+)?)\s*(k)?\+?/i.exec(t);
  const usdN = usd ? Math.round(parseFloat(usd[1].replace(/,/g, '')) * (usd[2] ? 1000 : 1)) : 0;
  if (usd && /credit|free|grant|worth|value/i.test(t) && !pct) return { kind: 'credits', value: '$' + usdN.toLocaleString('en-US'), valueNote: /value|worth|retail/i.test(t) && !/credit/i.test(t) ? 'value' : /\/mo\b|\/month|per month|a month|every month|monthly/i.test(t) ? 'per month' : 'in credit', usd: usdN };
  if (pct) return { kind: 'discount', value: pct[1] + '%', valueNote: 'off', usd: 0 };
  const yr = /(\d+)[-\s](year|month)s?\b/i.exec(t);
  if (/free/i.test(t) && yr) return { kind: 'program', value: `${yr[1]} ${yr[2][0] === 'y' ? 'yr' : 'mo'}`, valueNote: 'free', usd: 0 };
  if (/free/i.test(t)) return { kind: 'free', value: 'Free', valueNote: 'for students', usd: 0 };
  return { kind: 'discount', value: 'Deal', valueNote: 'student price', usd: 0 };
};
const PALETTE = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6'];
const studentDeal = ({ name, offer, details, perks, steps, url, region, sub, hot, color, mono, gh }) => {
  const p = priced(offer);
  const c = /^#[0-9a-f]{6}$/i.test(color || '') ? color.toUpperCase() : PALETTE[name.length % PALETTE.length];
  return {
    id: uniq(slug(name) + '-student'), name, brand: name, cat: 'student', ...p,
    pitch: clip(offer, 140), details: clip(details, 600),
    perks: perks.filter(Boolean).slice(0, 3).map(s => clip(s, 38)),
    steps: steps.length ? steps : ['Open the offer page', 'Verify your student status', 'Claim it on the official site'],
    url, code: null, card: false, expires: null,
    src: null, srcUrl: null,
    hot: !!hot, isNew: true,
    tags: ['students', sub && sub.toLowerCase(), gh ? 'student pack' : null, region && region !== 'Global' ? region.toLowerCase() : null].filter(Boolean),
    color: c, color2: lighten(c), icon: null,
    mono: (mono || name[0] || '?').toUpperCase().slice(0, 2), added: TODAY
  };
};
const seen = new Set(known);
for (const o of so) {
  if (o.verification !== 'verified' || !KEEP.has(o.category) || !/^https?:\/\//.test(o.claimUrl || '')) continue;
  const k = norm(o.name); if (!k || seen.has(k)) continue; seen.add(k);
  const notes = (o.notes || []).filter(n => !/:\s*$/.test(n));
  added.push(studentDeal({
    name: o.name, offer: o.offer,
    details: `${o.description}. ${notes[0] || ''} ${o.disclaimer || ''}`.replace(/\.\./g, '.'),
    perks: [o.subcategory, o.location && o.location !== 'Global' ? o.location + ' only' : 'Worldwide', ...(o.tags || [])],
    steps: notes.slice(0, 3).map(s => clip(s, 180)),
    url: o.claimUrl, region: o.location, sub: o.subcategory,
    hot: o.featuredOrder != null, color: o.accent, mono: o.initial, gh: o.githubOffer
  }));
}
const APP_SKIP = new Set(['Devices & lifestyle']);
for (const o of soApp) {
  if (APP_SKIP.has(o.cat) || !/^https?:\/\//.test(o.url || '')) continue;
  const k = norm(o.name); if (!k || seen.has(k)) continue; seen.add(k);
  added.push(studentDeal({
    name: o.name, offer: o.offer, details: `${o.offer}. Eligibility: ${o.elig}.`,
    perks: [o.cat, o.elig], steps: [], url: o.url, sub: o.cat, gh: o.gh === '1'
  }));
}

data.deals.push(...added);
data.updated = TODAY;
await writeFile(new URL('data/deals.json', root), JSON.stringify(data, null, 2) + '\n');
const by = added.reduce((a, d) => (a[d.cat] = (a[d.cat] || 0) + 1, a), {});
console.log(`added ${added.length}`, by, `total ${data.deals.length}`);
