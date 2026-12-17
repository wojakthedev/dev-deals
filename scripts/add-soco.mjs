// Merges student offers (saved JSON at data/raw/src/soco/p1.json) into data/deals.json
// under the Students category. Sources are credited to the provider's own site only.
// Usage: node scripts/add-soco.mjs data/raw/src/gh/si.json
import { readFile, writeFile } from 'node:fs/promises';

const read = async p => JSON.parse(await readFile(p, 'utf8'));
const data = await read('data/deals.json');
const offers = await read('data/raw/src/soco/p1.json');
const siRaw = await read(process.argv[2]);
const TODAY = '2026-12-14';
// Offers without a single claim link: take the official per-country link from the saved detail files.
import { readdirSync, readFileSync } from 'node:fs';
const detail = {};
try { for (const fn of readdirSync('data/raw/src/soco/detail')) { const o = JSON.parse(readFileSync('data/raw/src/soco/detail/' + fn, 'utf8')); detail[o.slug] = o; } } catch {}
const altLink = slug => {
  let a = {}; try { a = JSON.parse(detail[slug]?.alt_links || '{}'); } catch {}
  for (const k of ['US', 'GB', 'UK', ...Object.keys(a)]) { const l = [].concat(a[k] || []).find(x => /^https:\/\//.test(x.url || '')); if (l) return { url: l.url }; }
  return null;
};
// Redirect links resolved by hand to where they land (the brand's verification partner page).
const RESOLVED = {
  'studentbeans/flixbus': 'https://www.studentbeans.com/student-discount/uk/flixbus',
  'studentbeans/scite': 'https://www.studentbeans.com/student-discount/uk/scite',
  'studentbeans/taskade': 'https://www.studentbeans.com/student-discount/uk/taskade',
  'studentbeans/bambu-lab': 'https://www.studentbeans.com/student-discount/uk/bambu-lab',
};
const stripTrack = u => { try { const x = new URL(u); for (const k of [...x.searchParams.keys()]) if (/^(ref|utm_.*|via|source|aff.*|partner)$/i.test(k)) x.searchParams.delete(k); return x.toString(); } catch { return u; } };

const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\b(free|tier|plan|pro|premium|student|students|studentdiscount|education|edu|for|pack|the|discount|membership)\b/g, '').replace(/[^a-z0-9]/g, '');
const host = u => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return null; } };
const urlKey = u => { try { const x = new URL(u); return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/$/, '')).toLowerCase(); } catch { return null; } };
const titleSlug = t => t.toLowerCase().replace(/\+/g, 'plus').replace(/^\./, 'dot-').replace(/\./g, 'dot').replace(/&/g, 'and').normalize('NFD').replace(/[^a-z0-9]/g, '');
const icons = new Map();
for (const i of (Array.isArray(siRaw) ? siRaw : siRaw.icons)) {
  const v = { slug: i.slug || titleSlug(i.title), hex: '#' + i.hex };
  const k = String(i.title).toLowerCase().replace(/[^a-z0-9]/g, '');
  icons.set(k, v);
  for (const a of i.aliases?.aka || []) { const ak = a.toLowerCase().replace(/[^a-z0-9]/g, ''); if (!icons.has(ak)) icons.set(ak, v); }
}
const PALETTE = ['#8B7CFF', '#FF8A65', '#4FC3F7', '#66BB6A', '#F06292', '#FFB74D', '#4DB6AC', '#9575CD', '#7986CB', '#E57373'];
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const lighten = hex => { const n = parseInt(hex.slice(1), 16); const f = v => Math.round(v + (255 - v) * 0.55); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase(); };
const mono = name => { const w = name.replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean); return ((w[0]?.[0] || '?') + (w[1]?.[0] || w[0]?.[1] || '')).toUpperCase().replace(/^(.)(.)$/, (m, a, b) => a + b.toLowerCase()); };
const slugId = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
const tidy = s => String(s || '').replace(/\s+/g, ' ').trim();
const cut = (s, n) => s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s;

function price(o) {
  const t = tidy(o.offer);
  const tag = (o.tag2 || '').toLowerCase();
  const usd = t.match(/\$\s?([\d,]+(?:\.\d+)?)\s*(k)?/i);
  const pct = t.match(/(\d{1,3})\s?%/);
  if (tag === 'credit' && usd) {
    const n = Math.round(parseFloat(usd[1].replace(/,/g, '')) * (usd[2] ? 1000 : 1));
    return { kind: 'credits', value: '$' + n.toLocaleString('en-US'), valueNote: 'in credit', usd: n };
  }
  if (pct && tag !== 'free') return { kind: 'discount', value: pct[1] + '%', valueNote: 'off', usd: 0 };
  if (tag === 'trial') { const m = t.match(/(\d+)[-\s](day|week|month)s?/i); return { kind: 'trial', value: m ? `${m[1]} ${m[2].toLowerCase()}${m[1] === '1' ? '' : 's'}` : 'Trial', valueNote: 'free trial', usd: 0 }; }
  if (tag === 'discount') {
    if (usd) return { kind: 'discount', value: '$' + usd[1], valueNote: cut(tidy(t.slice(t.indexOf(usd[0]) + usd[0].length)).replace(/^[-–:,]\s*/, '') || 'student price', 26), usd: 0 };
    return { kind: 'discount', value: 'Discount', valueNote: 'for students', usd: 0 };
  }
  if (tag === 'credit') return { kind: 'credits', value: 'Credits', valueNote: 'for students', usd: 0 };
  return { kind: 'free', value: 'Free', valueNote: 'for students', usd: 0 };
}

// ---- dedupe against what is already on the site ----
const students = data.deals.filter(d => d.cat === 'student');
const seenName = new Set(students.flatMap(d => [norm(d.name), norm(d.brand)]).filter(Boolean));
const seenUrl = new Set(students.map(d => urlKey(d.url)).filter(Boolean));
const seenId = new Set(data.deals.map(d => d.id));

let added = 0, dupes = 0, skipped = 0;
for (const o of offers) {
  const name = tidy(o.name);
  let url = o.claim_url && /^https:\/\//.test(o.claim_url) ? o.claim_url : (altLink(o.slug)?.url || null);
  if (url && /studentoffersteam\.workers\.dev/.test(url)) { const p = new URL(url).pathname.slice(1); url = RESOLVED[p] || null; }
  if (url) url = stripTrack(url);
  if (!name || !url || !o.offer) { skipped++; continue; }
  const h = host(url);
  if (h && /studentoffers\.co$/.test(h)) { skipped++; continue; }
  const n = norm(name), uk = urlKey(url);
  if ((n && seenName.has(n)) || (uk && seenUrl.has(uk))) { dupes++; continue; }
  if (n) seenName.add(n); if (uk) seenUrl.add(uk);

  let id = slugId(name) + '-student';
  while (seenId.has(id)) id += '-2';
  seenId.add(id);

  let extra = {};
  try { extra = o.extra_info ? JSON.parse(o.extra_info) : {}; } catch {}
  const notes = (extra.important_notes || []).map(x => tidy(x.text)).filter(Boolean);
  const desc = tidy(o.description).replace(/[^.!?]*\b(claim offer|studentoffers|student offers)\b[^.!?]*[.!?]?/gi, '').replace(/[.\s]+$/, '');
  const details = [tidy(o.offer) + '.', desc && desc + '.', ...notes, extra.disclaimer && tidy(extra.disclaimer)].filter(Boolean).join(' ').replace(/\.\./g, '.');

  const key = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const ic = icons.get(key) || icons.get(name.split(/[\s(:–-]/)[0].toLowerCase().replace(/[^a-z0-9]/g, ''));
  const color = ic?.hex && ic.hex !== '#000000' && ic.hex !== '#FFFFFF' ? ic.hex : PALETTE[hash(name) % PALETTE.length];
  const p = price(o);
  const where = o.location && o.location !== 'Global' ? o.location : null;

  data.deals.push({
    id, name, brand: name, cat: 'student', ...p,
    pitch: cut(tidy(o.offer), 120),
    details: cut(details, 520),
    perks: [o.category_sub, o.github_offer ? 'GitHub Student Pack' : null, where].filter(Boolean),
    steps: o.github_offer
      ? ['Get the GitHub Student Developer Pack at education.github.com.', `Open the ${h} offer page and connect your GitHub account.`, 'Activate the offer.']
      : [`Open the ${h} student page.`, 'Verify your student status (school email, student ID, UNiDAYS or Student Beans).', 'Activate the offer on your account.'],
    url, code: null, card: null, expires: null,
    src: h, srcUrl: url, hot: o.featured_order != null, isNew: true,
    tags: [...new Set(['students', tidy(o.category_main).toLowerCase(), where && where.toLowerCase()].filter(Boolean))],
    color, color2: lighten(color), icon: ic?.slug || null, mono: mono(name), added: TODAY,
  });
  added++;
}
await writeFile('data/deals.json', JSON.stringify(data, null, 2) + '\n');
console.log({ offers: offers.length, added, dupes, skipped, total: data.deals.length, students: data.deals.filter(d => d.cat === 'student').length });
