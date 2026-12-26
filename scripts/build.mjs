// Builds the generated parts of every site from data/ + shared/ + brand/.
// Usage: node scripts/build.mjs [glass|brutal|orbit ...]
import {readFile, writeFile, mkdir, cp, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGlassPages } from './glass-pages.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITES = ['glass', 'brutal', 'orbit'];
const picked = process.argv.slice(2).filter(a => SITES.includes(a));
const targets = picked.length ? picked : SITES;

const readJSON = async p => JSON.parse(await readFile(path.join(root, p), 'utf8'));

const data = await readJSON('data/deals.json');
// Only credit the provider's own site (or GitHub Education); never third-party lists.
const officialSource = d => {
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };
  const base = h => h && h.split('.').slice(-2).join('.');
  const h = host(d.url), s = d.src || '';
  const ok = s === 'education.github.com' || (h && /^[a-z0-9.-]+\.[a-z]+$/i.test(s) && base(s) === base(h));
  if (!ok) { d.src = h; d.srcUrl = h ? d.url : null; }
  else if (base(host(d.srcUrl)) !== base(s) && s !== 'education.github.com') d.srcUrl = d.url;
};
// Strip third-party referral / affiliate codes from links (our own premium partner links stay).
const REHOME = { 'assemblyai.cello.so': 'https://www.assemblyai.com/', 'webviews.swiggy.com': 'https://www.swiggy.com/' };
const noRef = u => {
  try {
    const x = new URL(u);
    if (REHOME[x.hostname]) return REHOME[x.hostname];
    for (const k of [...x.searchParams.keys()]) if (/^(ref|refcode|referral.*|aff.*|affiliate.*|ic|code|invite.*|via|source|utm_.*|pid|af_.*|c|is_retargeting|deep_link_value)$/i.test(k)) x.searchParams.delete(k);
    return x.toString();
  } catch { return u; }
};
for (const d of data.deals) {
  if (d.premium) continue;
  d.url = noRef(d.url); if (d.srcUrl) d.srcUrl = noRef(d.srcUrl);
  for (const k of ['details', 'pitch']) if (d[k]) d[k] = d[k].replace(/[^.!?]*\b(referral link|claim offer|studentoffers(\.co)?)\b[^.!?]*[.!?]?/gi, '').replace(/\s{2,}/g, ' ').trim();
}
data.deals.forEach(officialSource);
const icons = await readJSON('data/icons.json');
// Real logos (scripts/fetch-logos.mjs) for deals without a Simple Icon.
let logos = {};
try { logos = await readJSON('data/logos.json'); } catch {}
const usedLogos = new Set();
for (const d of data.deals) {
  if (d.icon && icons[d.icon]) continue;
  let h = null; try { h = new URL(d.url).hostname.replace(/^www\./, '').toLowerCase(); } catch {}
  if (h && logos[h]) { d.logo = '/logos/' + logos[h]; usedLogos.add(logos[h]); }
}
// Clean, readable URL for every deal: devdeals.site/<slug> (stable: brand + name).
const RESERVED = new Set(['index', '404', 'store', 'explore', 'brand', 'css', 'js', 'data', 'logos', 'api', 'favicon', 'robots', 'sitemap', 'uncensored-ai-models', 'christmas-deals', 'new-year-deals', 'open-source-programs', 'lifetime-deals', 'free-ai-api-no-credit-card', 'free-hosting-no-credit-card', 'startup-programs-for-bootstrapped-startups', 'developer-deals-statistics', 'student-discounts-worldwide', 'student-discounts-india', 'es', 'pt', 'fr', 'de', 'id', 'llms', 'llms-full', 'about', ...data.cats.map(c => c.slug)]);
const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/\+/g, ' plus ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const usedSlugs = new Set();
for (const d of data.deals) {
  const name = d.name.toLowerCase().includes(d.brand.toLowerCase()) ? d.name : d.brand + ' ' + d.name;
  let s = slugify(name);
  if (s.length > 64) s = s.slice(0, 64).replace(/-[^-]*$/, '');
  if (!s) s = slugify(d.id);
  let out = s, i = 2;
  while (RESERVED.has(out) || usedSlugs.has(out)) out = s + '-' + i++;
  usedSlugs.add(out);
  d.slug = out;
  // A discount is still a purchase, so it never counts as "no card needed".
  if (d.kind === 'discount' && d.card === false) d.card = null;
  // Student imports carried card:false as a default. Keep it only when the offer text says so.
  if (d.cat === 'student' && d.card === false && !/no (credit |payment |debit )?card|without (a |adding a )?(credit |payment )?card|no payment method|card (is )?(not|n't) (needed|required)/i.test([d.pitch, d.details, d.valueNote, ...(d.perks || []), ...(d.steps || [])].join(' '))) d.card = null;
  // Holiday offers that still run at New Year feed /new-year-deals/.
  if ((d.tags || []).some(t => t === 'christmas' || t === 'new-year') && (!d.expires || d.expires >= '2026-12-31')) d.tags = [...d.tags, 'new-year-sale'];
  // Computed tags behind the "no credit card" guide pages.
  if (d.card === false && d.kind !== 'discount' && d.cat === 'ai-api') d.tags = [...(d.tags || []), 'api-no-card'];
  if (d.card === false && d.kind === 'free' && d.cat === 'stack') d.tags = [...(d.tags || []), 'hosting-no-card'];
}
let radar = { items: [] };
try { radar = await readJSON('data/radar.json'); } catch { console.warn('no data/radar.json yet, radar snapshot empty'); }

/* ---------- validate ---------- */
const problems = [];
const seen = new Set();
const catIds = new Set(data.cats.map(c => c.id));
for (const d of data.deals) {
  if (seen.has(d.id)) problems.push(`duplicate id: ${d.id}`);
  seen.add(d.id);
  if (!catIds.has(d.cat)) problems.push(`${d.id}: unknown cat "${d.cat}"`);
  if (!data.kinds[d.kind]) problems.push(`${d.id}: unknown kind "${d.kind}"`);
  for (const k of ['name', 'brand', 'value', 'pitch', 'details', 'url']) if (!d[k]) problems.push(`${d.id}: missing ${k}`);
  if (d.url && !/^https:\/\//.test(d.url)) problems.push(`${d.id}: url must be https`);
  if (d.srcUrl && !/^https:\/\//.test(d.srcUrl)) problems.push(`${d.id}: srcUrl must be https`);
  if (d.expires && !/^\d{4}-\d{2}-\d{2}$/.test(d.expires)) problems.push(`${d.id}: expires must be YYYY-MM-DD`);
  if (typeof d.usd !== 'number') problems.push(`${d.id}: usd must be a number`);
  if (!Array.isArray(d.steps) || !d.steps.length) problems.push(`${d.id}: needs steps`);
}
if (problems.length) {
  console.error('deals.json has problems:\n  ' + problems.join('\n  '));
  process.exit(1);
}

const usedIcons = {};
for (const d of data.deals) if (d.icon && icons[d.icon]) usedIcons[d.icon] = icons[d.icon];

const payload = {
  ...data,
  icons: usedIcons,
  radar: { source: radar.source || 'Hacker News via Algolia', updated: radar.updated || null, items: (radar.items || []).slice(0, 24) }
};
const dealsJs = `/* generated by scripts/build.mjs from data/deals.json, do not edit */\nwindow.DEVDEALS=${JSON.stringify(payload)};\n`;
const feed = JSON.stringify({ updated: data.updated, cats: data.cats, kinds: data.kinds, deals: data.deals }, null, 2);

const HEADERS = `/favicon.ico
  Cache-Control: public, max-age=86400

/*.png
  Cache-Control: public, max-age=86400

/site.webmanifest
  Content-Type: application/manifest+json
  Cache-Control: public, max-age=86400

/llms*.txt
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=3600

/sitemap.xml
  Cache-Control: public, max-age=3600

/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/data/*
  Cache-Control: public, max-age=600
  Access-Control-Allow-Origin: *

/brand/*
  Cache-Control: public, max-age=86400

/logos/*
  Cache-Control: public, max-age=604800

# Keep the pages.dev copy out of search; devdeals.site is the real address.
https://devdeals.pages.dev/*
  X-Robots-Tag: noindex
`;

// Removed or renamed deal pages go to the closest live page instead of a 404.
const REDIRECTS = [
  ['/mojoauth-20-off', '/new-year-deals/'],
  ['/right-suite-credits-up-to-57-off', '/new-year-deals/'],
  ['/serverhost-christmas-vps-from-12-88-year', '/serverhost-boxing-day-vps-from-10-88-year'],
];
for (const site of targets) {
  const siteDir = path.join(root, 'sites', site);
  const pub = path.join(siteDir, 'public');
  await mkdir(path.join(pub, 'data'), { recursive: true });
  await mkdir(path.join(pub, 'js'), { recursive: true });

  await writeFile(path.join(pub, 'data', 'deals.js'), dealsJs);
  await writeFile(path.join(pub, 'data', 'deals.json'), feed);
  await cp(path.join(root, 'shared', 'core.js'), path.join(pub, 'js', 'core.js'));
  await cp(path.join(root, 'shared', 'mark3d.js'), path.join(pub, 'js', 'mark3d.js'));
  await cp(path.join(root, 'brand'), path.join(pub, 'brand'), { recursive: true });
  await cp(path.join(root, 'brand', `favicon-${site}.svg`), path.join(pub, 'favicon.svg'));
  await writeFile(path.join(pub, '_headers'), HEADERS);
  if (site === 'glass') await writeFile(path.join(pub, '_redirects'), REDIRECTS.filter(([from]) => !data.deals.some(d => '/' + d.slug === from)).map(([from, to]) => `${from} ${to} 301`).join('\n') + '\n');
  if (site === 'glass') {
    await rm(path.join(pub, 'logos'), { recursive: true, force: true });
    await mkdir(path.join(pub, 'logos'), { recursive: true });
    for (const f of usedLogos) await cp(path.join(root, 'data', 'logos', f), path.join(pub, 'logos', f));
  }
  if (site === 'glass') {
    // favicons (ico/png), touch + maskable icons and the social preview image, served from the root
    for (const f of await readdir(path.join(root, 'brand', 'glass-icons'))) await cp(path.join(root, 'brand', 'glass-icons', f), path.join(pub, f));
    await writeFile(path.join(pub, 'site.webmanifest'), JSON.stringify({
      name: 'DevDeals', short_name: 'DevDeals', description: 'Free AI credits, open models and developer perks in one store.',
      start_url: '/', scope: '/', display: 'standalone', background_color: '#F2F1EE', theme_color: '#F2F1EE',
      icons: [
        { src: '/favicon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/favicon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }
      ]
    }, null, 2));
    await writeFile(path.join(pub, 'robots.txt'), `# DevDeals: https://devdeals.site
# Every page is open to search engines and AI crawlers.
User-agent: *
Allow: /
Disallow: /api/

# AI crawlers are welcome; a plain-text map lives at /llms.txt
User-agent: GPTBot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: ClaudeBot
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
Allow: /

Sitemap: https://devdeals.site/sitemap.xml
`);
  } else {
    await writeFile(path.join(pub, 'robots.txt'), 'User-agent: *\nAllow: /\n');
  }

  await rm(path.join(siteDir, 'functions'), { recursive: true, force: true });
  await cp(path.join(root, 'shared', 'functions'), path.join(siteDir, 'functions'), { recursive: true });

  if (site === 'glass') console.log(`glass pages: ${await buildGlassPages(root, { ...data, icons: usedIcons })}`);

  console.log(`built ${site}: ${data.deals.length} deals, ${Object.keys(usedIcons).length} icons, ${usedLogos.size} logos, ${payload.radar.items.length} radar items`);
}
