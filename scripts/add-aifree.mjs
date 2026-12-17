// Merges the aifree.dev open dataset (CC BY 4.0, saved at data/raw/src/aifree/offers.json)
// into data/deals.json. Only verified, unexpired, non-flagged offers; each links to the
// provider's own page. The site footer carries the required "Data from aifree.dev" credit.
// Usage: node scripts/add-aifree.mjs data/raw/src/gh/si.json
import { readFile, writeFile } from 'node:fs/promises';
const read = async p => JSON.parse(await readFile(p, 'utf8'));
const data = await read('data/deals.json');
const { offers } = await read('data/raw/src/aifree/offers.json');
const siRaw = await read(process.argv[2]);
const TODAY = '2026-12-18';

const tidy = s => String(s || '').replace(/\s+/g, ' ').trim();
const cut = (s, n) => (s = tidy(s)).length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '').replace(/[,;:]$/, '') + '…' : s;
const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\b(free|tier|plan|plans|trial|credits?|signup|the|for|program|api|ai)\b/g, '').replace(/[^a-z0-9]/g, '');
const urlKey = u => { try { const x = new URL(u); return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/$/, '')).toLowerCase(); } catch { return null; } };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return null; } };
const clean = u => {
  try {
    const x = new URL(u);
    for (const k of [...x.searchParams.keys()]) if (/^(r|rid|referrer.*|ref.*|aff.*|utm_.*|via|partner.*|source|campaign|invite.*|code|fpr|gclid|fbclid|lmref|mc_.*)$/i.test(k)) x.searchParams.delete(k);
    x.hash = '';
    return x.toString();
  } catch { return null; }
};
const titleSlug = t => t.toLowerCase().replace(/\+/g, 'plus').replace(/^\./, 'dot-').replace(/\./g, 'dot').replace(/&/g, 'and').normalize('NFD').replace(/[^a-z0-9]/g, '');
const icons = new Map();
for (const i of (Array.isArray(siRaw) ? siRaw : siRaw.icons)) {
  const v = { slug: i.slug || titleSlug(i.title), hex: '#' + i.hex };
  icons.set(String(i.title).toLowerCase().replace(/[^a-z0-9]/g, ''), v);
  for (const a of i.aliases?.aka || []) { const k = a.toLowerCase().replace(/[^a-z0-9]/g, ''); if (!icons.has(k)) icons.set(k, v); }
}
const PALETTE = ['#8B7CFF', '#FF8A65', '#4FC3F7', '#66BB6A', '#F06292', '#FFB74D', '#4DB6AC', '#9575CD', '#7986CB', '#E57373'];
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const lighten = hex => { const n = parseInt(hex.slice(1), 16); const f = v => Math.round(v + (255 - v) * 0.55); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase(); };
const mono = name => { const w = name.replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean); return ((w[0]?.[0] || '?') + (w[1]?.[0] || w[0]?.[1] || '')).toUpperCase().replace(/^(.)(.)$/, (m, a, b) => a + b.toLowerCase()); };
const slugId = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
const num = n => n >= 1e9 ? +(n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? +(n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? +(n / 1e3).toFixed(1) + 'K' : n.toLocaleString('en-US');

// Brand: the provider name, or (when the dataset gives a hostname) the offer name up to its first offer word.
const brandOf = o => {
  const p = tidy(o.provider);
  if (p && !/\.[a-z]{2,}$/i.test(p)) return p;
  return tidy(o.name.replace(/\s+[-–:].*$/, '').split(/\s(?:Free|\$|US\$|Startup|Starter|for|Signup|Sign-up|AI Startup|Credits?|Trial|Open|Limited|Developer|DeepStart|\d)/)[0]) || p;
};

function catOf(o) {
  const t = (o.name + ' ' + o.headline).toLowerCase();
  if (o.freeType === 'nonprofit-program' || /\b(research|science|scientific)\b/.test(t) && /grant|program/.test(t)) return 'perk';
  if (/\bhosting\b/.test(t)) return 'stack';
  if (o.freeType === 'student-program' || (o.audiences || []).includes('students') && /student|educat|teacher|school|universit/.test(t)) return 'student';
  if (o.freeType === 'startup-program') return 'startup';
  if (o.freeType === 'nonprofit-program' || /\b(research|science|scientific)\b/.test(t) && /grant|program/.test(t)) return 'perk';
  if (o.category === 'api-credits') return 'ai-api';
  if (o.category === 'coding') return 'coding';
  if (o.category === 'other' && /\b(gpu|cloud|compute|vm|vps|server|linode|kubernetes|upcloud|exoscale)\b/.test(t)) return 'cloud';
  if (o.openSource && o.freeType === 'fully-free' && /\bmodel\b|weights|self-host|own gpu/.test(t)) return 'open';
  if (o.category === 'other') return 'tools';
  return 'work';
}

function price(o) {
  const a = o.amount;
  const pd = o.resets?.period;
  const per = pd === 'daily' ? '/day' : pd === 'weekly' ? '/week' : pd === 'monthly' ? '/mo' : pd === 'hourly' ? '/hour' : a?.recurring ? '/mo' : '';
  if (a && /^(USD|US\$|\$)$/i.test(a.unit) && a.value > 0) {
    const n = Math.round(a.value);
    return { kind: 'credits', value: '$' + n.toLocaleString('en-US'), valueNote: per ? 'credit ' + per : 'in credit', usd: per ? 0 : n };
  }
  if (a && a.value > 0 && /token/i.test(a.unit)) return { kind: o.freeType === 'free-credits' ? 'credits' : 'free', value: num(a.value), valueNote: 'tokens' + (per ? ' ' + per : ' free'), usd: 0 };
  if (o.freeType === 'free-trial') return { kind: 'trial', value: a?.validDays ? a.validDays + ' days' : 'Trial', valueNote: 'free trial', usd: 0 };
  if (/program$/.test(o.freeType)) return { kind: 'program', value: 'Apply', valueNote: o.freeType === 'startup-program' ? 'startup program' : o.freeType === 'student-program' ? 'student program' : 'nonprofit program', usd: 0 };
  if (a && a.value > 0) {
    const unit = { GB: 'GB', images: a.value === 1 ? 'image' : 'images', months: a.value === 1 ? 'month' : 'months', hours: a.value === 1 ? 'hour' : 'hours', minutes: 'min', requests: a.value === 1 ? 'request' : 'requests', credits: a.value === 1 ? 'credit' : 'credits' }[a.unit] || a.unit;
    if (a.unit === 'months') return { kind: 'trial', value: a.value + ' ' + unit, valueNote: 'free', usd: 0 };
    if (a.unit === 'GB') return { kind: 'free', value: a.value + ' GB', valueNote: 'free storage', usd: 0 };
    return { kind: 'free', value: num(a.value), valueNote: unit + (per ? ' ' + per : ' free'), usd: 0 };
  }
  if (o.freeType === 'fully-free') return { kind: o.openSource ? 'open' : 'free', value: 'Free', valueNote: o.openSource ? 'open source' : 'no paid plan', usd: 0 };
  return { kind: 'free', value: 'Free', valueNote: 'free tier', usd: 0 };
}

// ---- dedupe against what is already on the site ----
const seenName = new Set(data.deals.flatMap(d => [norm(d.name)]).filter(Boolean));
const seenUrl = new Set(data.deals.flatMap(d => [urlKey(d.url), urlKey(d.srcUrl)]).filter(Boolean));
const seenHostCat = new Set(data.deals.map(d => host(d.url) + '|' + d.cat));
const seenBrandCat = new Set(data.deals.map(d => norm(d.brand) + '|' + d.cat));
const seenId = new Set(data.deals.map(d => d.id));
const st = { offers: offers.length, added: 0, dupes: 0, unverified: 0, expired: 0, nolink: 0, offtopic: 0 };
const byCat = {};

for (const o of offers) {
  if (o.status !== 'verified' || o.riskStatus !== 'clean' || o.successorSlug) { st.unverified++; continue; }
  if (o.expiryDate && o.expiryDate < TODAY) { st.expired++; continue; }
  const t = (o.name + ' ' + o.headline).toLowerCase();
  if (/referral|affiliate|essay|humaniz|rewriter|accent generator|summarizer|ai detector|topic generator|manga|homework|diri ai|playablenotes|vertov|voysum|monobot/.test(t) || !o.headline) { st.offtopic++; continue; }
  const brandKey = brandOf(o).toLowerCase().replace(/[^a-z0-9]/g, '');
  const known = icons.has(brandKey) || icons.has(brandKey.split(/(?=ai$)/)[0]);
  const devish = (o.audiences || []).some(x => ['developers', 'startups', 'students', 'educators', 'researchers', 'nonprofits'].includes(x)) || ['api-credits', 'coding', 'other'].includes(o.category);
  if (!devish && !known) { st.offtopic++; continue; }
  if (!o.amount && o.freeType === 'free-tier' && !known && !(o.audiences || []).includes('developers') && !['api-credits', 'coding'].includes(o.category)) { st.offtopic++; continue; }
  const url = clean(o.vendorUrl);
  const h = host(url);
  if (!url || !h || /aifree\.dev$/.test(h)) { st.nolink++; continue; }
  const name = tidy(o.name), brand = brandOf(o), cat = catOf(o);
  const n = norm(name), uk = urlKey(url);
  if ((n && seenName.has(n)) || seenUrl.has(uk) || seenHostCat.has(h + '|' + cat) || seenBrandCat.has(norm(brand) + '|' + cat)) { st.dupes++; continue; }
  seenName.add(n); seenUrl.add(uk); seenHostCat.add(h + '|' + cat); seenBrandCat.add(norm(brand) + '|' + cat);
  let id = slugId(name);
  while (seenId.has(id)) id += '-2';
  seenId.add(id);

  const key = brand.toLowerCase().replace(/[^a-z0-9]/g, '');
  const ic = icons.get(key) || icons.get(brand.split(/\s/)[0].toLowerCase().replace(/[^a-z0-9]/g, ''));
  const color = ic?.hex && !/^#(000000|FFFFFF)$/i.test(ic.hex) ? ic.hex : PALETTE[hash(brand) % PALETTE.length];
  const p = price(o);
  const elig = tidy(o.eligibility?.summary);
  const regions = (o.eligibility?.regions || []).filter(r => r && r !== 'global');
  const details = [tidy(o.whatYouGet), o.theCatch && 'The catch: ' + tidy(o.theCatch), elig && 'Who can get it: ' + elig].filter(Boolean).join(' ');
  const perks = (o.limits || []).slice(0, 3).map(l => cut(l, 64));
  if (o.cardRequired === false) perks.unshift('No card needed');
  const steps = [
    `Open ${brand} at ${h}.`,
    /program$/.test(o.freeType) ? 'Check you meet the eligibility rules, then submit the application.' : (o.signupRequired === false ? 'Use it right away; no account needed.' : 'Create a free account' + (o.cardRequired ? ' (a payment card is required).' : '.')),
    o.apiBaseUrl ? `Create an API key and point your client at ${o.apiBaseUrl}.` : 'Start using the free allowance from your dashboard.',
  ];
  data.deals.push({
    id, name, brand, cat, ...p,
    pitch: cut(o.headline, 120),
    details: cut(details, 620),
    perks: perks.slice(0, 4),
    steps,
    url, code: null, card: o.cardRequired ?? null, expires: o.expiryDate || null,
    src: h, srcUrl: url, hot: false, isNew: true,
    tags: [...new Set([o.category, ...(o.secondaryCategories || []), ...(o.audiences || []).filter(x => x !== 'everyone'), ...regions.map(r => r.toLowerCase())].filter(Boolean))].slice(0, 6),
    color, color2: lighten(color), icon: ic?.slug || null, mono: mono(brand), added: TODAY,
  });
  st.added++;
  byCat[cat] = (byCat[cat] || 0) + 1;
}
await writeFile('data/deals.json', JSON.stringify(data, null, 2) + '\n');
console.log({ ...st, byCat, total: data.deals.length });
