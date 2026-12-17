// Merges the parsed developer-tool and student lists (data/raw/freefordev.json,
// data/raw/studentdev.json) into data/deals.json. Sources are credited to the
// provider's own site only. Brand marks/colours come from the Simple Icons catalogue.
// Usage: node scripts/add-gh-lists.mjs data/raw/src/gh/si.json
import { readFile, writeFile } from 'node:fs/promises';

const read = async p => JSON.parse(await readFile(p, 'utf8'));
const data = await read('data/deals.json');
const dev = await read('data/raw/freefordev.json');
const stu = await read('data/raw/studentdev.json');
const siRaw = await read(process.argv[2]);
const TODAY = '2026-12-12';

// ---- categories ----
const NEW_CATS = [
  { id: 'tools', label: 'Dev Tools', short: 'Tools', blurb: 'Free tiers for CI, testing, monitoring, security, auth and more.', slug: 'dev-tools' },
  { id: 'apis', label: 'APIs & Data', short: 'APIs', blurb: 'Free APIs, email, storage, payments, maps and data services.', slug: 'apis-data' },
  { id: 'work', label: 'Productivity & Design', short: 'Work', blurb: 'Free tools for teams, design, forms, docs and project tracking.', slug: 'productivity' },
];
for (const c of NEW_CATS) if (!data.cats.some(x => x.id === c.id)) {
  const at = data.cats.findIndex(x => x.id === 'server') + 1;
  data.cats.splice(at + NEW_CATS.indexOf(c), 0, c);
}
const SECTION = {
  'Generative AI': 'ai-api', 'Code Generation': 'coding',
  PaaS: 'stack', BaaS: 'stack', 'Web Hosting': 'stack', 'Managed Data Services': 'stack', 'CDN and Protection': 'stack', DNS: 'stack', Domain: 'stack',
  IaaS: 'server', 'Docker Related': 'server', 'Remote Desktop Tools': 'server',
  'APIs, Data, and ML': 'apis', Email: 'apis', 'Messaging and Streaming': 'apis', 'Storage and Media Processing': 'apis', 'Data Visualization on Maps': 'apis',
  'Payment and Billing Integration': 'apis', 'Screenshot APIs': 'apis', Search: 'apis', 'International Mobile Number Verification API and SDK': 'apis',
  'Tools for Teams and Collaboration': 'work', 'Issue Tracking and Project Management': 'work', Forms: 'work', 'Design and UI': 'work', Font: 'work', CMS: 'work',
  'Low-code Platform': 'work', 'Dev Blogging Sites': 'work', 'Commenting Platforms': 'work', 'Translation Management': 'work', 'Education and Career Development': 'work',
  Miscellaneous: 'work', 'Other Free Resources': 'work',
};
const SKIP = new Set(['Major Cloud Providers']);

// ---- helpers ----
const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\b(free|tier|plan|student|students|education|edu|for|pack|the)\b/g, '').replace(/[^a-z0-9]/g, '');
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };
const titleSlug = t => t.toLowerCase().replace(/\+/g, 'plus').replace(/^\./, 'dot-').replace(/\./g, 'dot').replace(/&/g, 'and').normalize('NFD').replace(/[^a-z0-9]/g, '');
const icons = new Map();
for (const i of (Array.isArray(siRaw) ? siRaw : siRaw.icons)) {
  const v = { slug: i.slug || titleSlug(i.title), hex: '#' + i.hex };
  icons.set(norm(i.title), v);
  for (const a of i.aliases?.aka || []) if (!icons.has(norm(a))) icons.set(norm(a), v);
}
const PALETTE = ['#8B7CFF', '#FF8A65', '#4FC3F7', '#66BB6A', '#F06292', '#FFB74D', '#4DB6AC', '#9575CD', '#7986CB', '#E57373'];
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const lighten = hex => { const n = parseInt(hex.slice(1), 16); const f = v => Math.round(v + (255 - v) * 0.55); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase(); };
const mono = name => { const w = name.replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean); return ((w[0]?.[0] || '?') + (w[1]?.[0] || w[0]?.[1] || '')).toUpperCase().replace(/^(.)(.)$/, (m, a, b) => a + b.toLowerCase()); };
const clean = t => t.replace(/#opensource/gi, '').replace(/\s+/g, ' ').replace(/\s+([.,])/g, '$1').trim();
const sentence = (t, max = 120) => { const s = (t.match(/^.+?[.!?](\s|$)/) || [t])[0].trim(); return s.length > max ? s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : s; };
const slugId = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

function price(t, student) {
  const usd = t.match(/\$\s?([\d,]+(?:\.\d+)?)\s*(k)?\b[^.]{0,40}?\b(credit|credits)/i) || t.match(/(?:credit|credits)[^.]{0,20}?\$\s?([\d,]+)(k)?/i);
  if (usd) { const n = Math.round(parseFloat(usd[1].replace(/,/g, '')) * (usd[2] ? 1000 : 1)); if (n > 0 && n < 1e6) return { kind: 'credits', value: '$' + n.toLocaleString('en-US'), valueNote: 'in credit', usd: n }; }
  const pct = t.match(/(\d{1,3})\s?%\s*(?:off|discount)/i) || t.match(/(?:discount|save)[^.]{0,15}?(\d{1,3})\s?%/i);
  if (pct) return { kind: 'discount', value: pct[1] + '%', valueNote: 'off', usd: 0 };
  if (/trial/i.test(t) && !/free (plan|tier|forever)/i.test(t)) return { kind: 'trial', value: 'Trial', valueNote: 'free trial', usd: 0 };
  if (/open[ -]?source|self-host/i.test(t) && !student) return { kind: 'free', value: 'Free', valueNote: 'open source', usd: 0 };
  return { kind: 'free', value: 'Free', valueNote: student ? 'for students' : 'plan', usd: 0 };
}

// ---- dedupe sets ----
const seenName = new Set(), seenHost = new Set(), seenId = new Set(data.deals.map(d => d.id));
for (const d of data.deals) { seenName.add(norm(d.name)); seenName.add(norm(d.brand)); }
for (const d of data.deals) if (d.cat !== 'student') { const h = host(d.url); if (h) seenHost.add(h); }

function make(r, cat, student) {
  const t = clean(r.text || '');
  const name = clean(r.name).replace(/\s*\[.*?\]\s*/g, '');
  if (!name || !t || /^https?:/.test(name)) return null;
  const n = norm(name), h = host(r.url);
  if (!n || seenName.has(n)) return null;
  if (!student && h && seenHost.has(h)) return null;
  seenName.add(n); if (!student && h) seenHost.add(h);
  let id = slugId(name) + (student ? '-student' : '');
  while (seenId.has(id)) id += '-2';
  seenId.add(id);
  const ic = icons.get(n) || icons.get(norm(name.split(/[\s(:–-]/)[0]));
  const color = ic?.hex && ic.hex !== '#000000' && ic.hex !== '#FFFFFF' ? ic.hex : PALETTE[hash(name) % PALETTE.length];
  const p = price(t, student);
  const sec = r.section.replace(/\s+/g, ' ');
  return {
    id, name, brand: name, cat, ...p,
    pitch: sentence(t),
    details: t.length > 420 ? t.slice(0, 419).replace(/\s+\S*$/, '') + '…' : t,
    perks: [sec],
    steps: student
      ? [`Open the ${h || name} student page.`, 'Verify your student status (school email, ID or GitHub Student Pack).', 'Activate the offer on your account.']
      : [`Sign up at ${h || name}.`, 'Pick the free plan and check its limits on the pricing page.'],
    url: r.url, code: null, card: /no (credit )?card|without a (credit )?card/i.test(t) ? false : null, expires: null,
    src: h, srcUrl: h ? r.url : null, hot: false, isNew: true,
    tags: [...new Set([student ? 'students' : 'free tier', sec.toLowerCase()])],
    color, color2: lighten(color), icon: ic?.slug || null, mono: mono(name), added: TODAY,
  };
}

let added = { student: 0 };
for (const r of stu) { const d = make(r, 'student', true); if (d) { data.deals.push(d); added.student++; } }
for (const r of dev) {
  if (SKIP.has(r.section)) continue;
  const cat = SECTION[r.section] || 'tools';
  const d = make(r, cat, false);
  if (d) { data.deals.push(d); added[cat] = (added[cat] || 0) + 1; }
}
await writeFile('data/deals.json', JSON.stringify(data, null, 2) + '\n');
console.log('added', added, 'total', data.deals.length);
