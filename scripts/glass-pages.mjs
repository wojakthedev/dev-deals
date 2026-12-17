// Generates the Glass edition's standalone pages (/store/ and one per category,
// e.g. /students/) from sites/glass/public/index.html, so nav, footer, bag and
// detail sheet stay identical to the home page. Called by build.mjs for glass.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

export async function buildGlassPages(root, data) {
  const pub = path.join(root, 'sites/glass/public');
  const home = (await readFile(path.join(pub, 'index.html'), 'utf8')).replace(/\r\n/g, '\n');
  const cut = (a, b) => {
    const i = home.indexOf(a), j = home.indexOf(b, i);
    if (i < 0 || j < 0) throw new Error(`glass-pages: marker not found: ${a} / ${b}`);
    return home.slice(i, j + b.length);
  };
  const header = cut('<header class="nav-wrap">', '</header>');
  const bg = cut('<div class="bg" aria-hidden="true">', '<div class="grain"></div>\n</div>');
  const tail = home.slice(home.indexOf('<footer class="foot">'), home.indexOf('</body>'));
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const COPY = {
    all: { h1: 'The whole <em>store</em>.', lede: 'Every free tier, credit grant, open model and perk we track, on one shelf. Filter, sort, grab what you need.' },
    'ai-api': { h1: 'Free <em>AI APIs</em>.', lede: 'Free tiers, signup grants and recurring credits for LLM, image and speech APIs. Most need no card.' },
    open: { h1: 'Free <em>models</em>.', lede: 'Open-weight models you can download, fine-tune and ship. Licenses and sizes on every card.' },
    coding: { h1: 'Free <em>AI coding</em>.', lede: 'Coding agents, IDEs and review bots with real free plans, not just a 7-day trial.' },
    cloud: { h1: 'Free <em>compute</em>.', lede: 'Cloud credits and free GPU hours, from notebooks to $300 trial grants.' },
    stack: { h1: 'Free <em>hosting</em> & DBs.', lede: 'Free tiers to host, store, email and ship your app without a bill.' },
    server: { h1: 'Free <em>servers</em>.', lede: 'Free VPS, dev boxes, containers and bot or game servers. What you get, the catch, and whether a card is needed.' },
    student: { h1: 'Free stuff for <em>students</em>.', lede: 'Verify once and unlock domains, cloud credit, IDEs, courses and Pro plans. Most of it comes through the GitHub Student Developer Pack.' },
    startup: { h1: 'Startup <em>credits</em>.', lede: 'The big programs for founders: up to six figures in cloud and AI credit.' },
    perk: { h1: 'Codes & <em>perks</em>.', lede: 'Promo codes, referral bonuses and limited-time perks. These move fast.' }
  };

  const STUDENT_EXTRA = `
  <section class="section student-guide" aria-labelledby="sg-title">
    <header class="sec-head">
      <div>
        <p class="kicker">N° 02 <span>Get verified</span></p>
        <h2 id="sg-title">One check, <em>dozens</em> of unlocks.</h2>
        <p class="sec-sub">Most student deals hang off one verification. Do it once, then claim the rest in an afternoon.</p>
      </div>
    </header>
    <ol class="how-grid">
      <li class="how-card glass">
        <span class="how-n">01</span>
        <h3>Verify with GitHub Education</h3>
        <p>Apply at education.github.com with your school email or a photo of your student ID. Approval usually takes a few days.</p>
        <a class="btn btn-dark btn-sm" href="https://education.github.com/pack" target="_blank" rel="noopener">Open GitHub Education ↗</a>
      </li>
      <li class="how-card glass">
        <span class="how-n">02</span>
        <h3>Grab the pack offers</h3>
        <p>Domains, Heroku, DigitalOcean, MongoDB, 1Password, Frontend Masters and more redeem from the pack page with your GitHub login.</p>
        <a class="btn btn-glass btn-sm" href="/students/?q=pack">Show pack deals</a>
      </li>
      <li class="how-card glass">
        <span class="how-n">03</span>
        <h3>Claim the standalone ones</h3>
        <p>JetBrains, Figma, Azure for Students, AWS Educate and Miro verify on their own sites. Same school email works.</p>
        <a class="btn btn-glass btn-sm" href="/students/?sort=value">Biggest first</a>
      </li>
    </ol>
  </section>`;

  const cats = [{ id: 'all', slug: 'store', label: 'All deals', blurb: 'Everything we track.' }, ...data.cats];
  const count = id => (id === 'all' ? data.deals.length : data.deals.filter(d => d.cat === id).length);
  let n = 0;
  const catPages = [];
  for (const c of cats) {
    if (c.id === 'all') continue;
    const copy = COPY[c.id] || { h1: esc(c.label), lede: esc(c.blurb) };
    const label = c.id === 'all' ? 'Store' : c.label;
    const title = c.id === 'all'
      ? `The DevDeals store: all ${count('all')} free developer deals`
      : `${c.label}: ${count(c.id)} free developer deals · DevDeals`;
    const desc = `${copy.lede.replace(/<[^>]+>/g, '')} ${count(c.id)} deals, checked ${data.updated}.`;
    catPages.push([c.slug, title, desc, c]);
  }

  // /explore/: sidebar + compact grid over every deal (app.js runs it in explore mode)
  const footless = tail.slice(tail.indexOf('</footer>') + '</footer>'.length);
  const ICO = p => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const xTitle = `Explore all ${count('all')} developer deals · DevDeals`;
  const xDesc = `Browse every free tier, credit grant, open model, free server and student offer in DevDeals by category. ${count('all')} deals, checked ${data.updated}.`;
  const xpPage = (slug, xTitle, xDesc, current, c = null) => `<!doctype html>
<html lang="en" class="xp-html">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(xTitle)}</title>
<meta name="description" content="${esc(xDesc)}">
<meta name="theme-color" content="#F2F1EE">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(xTitle)}">
<meta property="og:description" content="${esc(xDesc)}">
<meta name="twitter:card" content="summary">
<link rel="canonical" href="https://devdeals.pages.dev/${slug}/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/css/glass.css">
<script>window.DD_SITE = 'glass';</script>
<script src="/data/deals.js" defer></script>
<script src="/js/core.js" defer></script>
<script src="/js/app.js" defer></script>
</head>
<body class="is-explore" data-page-cat="all" data-explore data-xp-cat="${c ? c.id : 'all'}">
<a class="skip" href="#store">Skip to the deals</a>

${bg}
${header.replace(`href="/${current}/"`, `href="/${current}/" aria-current="page"`)}
<div class="xp">
  <aside class="xp-side" aria-label="Deal categories">
    <button type="button" class="xp-burger" data-action="xp-menu" aria-label="Show categories">${ICO('<path d="M4 7h16M4 12h16M4 17h16"/>')}<span>Categories</span></button>
    <p class="xp-label">Categories</p>
    <div class="xp-cats" data-cats></div>
    <p class="xp-side-foot">Checked <span data-stat="updated"></span> · <a href="https://github.com/wojakthedev" target="_blank" rel="noopener">GitHub</a> · <a href="https://x.com/wojakthedev" target="_blank" rel="noopener">X</a> @wojakthedev</p>
  </aside>

  <main class="xp-main" id="store">
    <nav class="xp-crumbs" aria-label="Breadcrumb"><a href="/">DevDeals</a><span aria-hidden="true">/</span><b data-xp-crumb>${c ? esc(c.label) : 'All deals'}</b></nav>
    <header class="xp-head">
      <span class="xp-head-ico" data-xp-ico aria-hidden="true"></span>
      <div>
        <h1 data-xp-title>${c ? esc(c.label) : 'All deals'}</h1>
        <p><span data-xp-blurb>${c ? esc(c.blurb) : 'Every deal in DevDeals.'}</span> · <span data-xp-n>${count(c ? c.id : 'all')} listed</span></p>
      </div>
    </header>
    <div class="xp-bar">
      <label class="xp-filter">${ICO('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>')}<input type="search" placeholder="Filter all deals…" data-store-q aria-label="Filter deals"></label>
      <div class="xp-seg" role="group" aria-label="Deal type" data-kind-tabs></div>
    </div>
    <div class="xp-bar xp-bar2">
      <span class="xp-bar-h">${ICO('<path d="M4 6h16M7 12h10M10 18h4"/>')}Refine</span>
      <label class="xp-toggle"><input type="checkbox" data-store-nocard><span>No card needed</span></label>
      <label class="xp-sort"><span>Sort</span>
        <select data-store-sort aria-label="Sort deals">
          <option value="hot">Hot first</option>
          <option value="value">Biggest value</option>
          <option value="new">Newest</option>
          <option value="ending">Ending soon</option>
          <option value="az">A to Z</option>
        </select>
      </label>
      <span class="xp-count" data-store-count></span>
    </div>
    <div class="xp-grid" data-grid aria-live="polite"></div>
    <div class="more-wrap"><button type="button" class="xp-more" data-more hidden>Show more</button></div>
${c && c.id === 'student' ? STUDENT_EXTRA : ''}
  </main>
</div>
${footless}</body>
</html>
`;
  const pages = [
    ['explore', xTitle, xDesc],
    ['store', `The DevDeals store: all ${count('all')} free developer deals`, `Every free tier, credit grant, open model and perk we track, on one shelf. ${count('all')} deals, checked ${data.updated}.`],
  ];
  for (const [slug, t, dsc, c] of [...pages, ...catPages]) {
    await mkdir(path.join(pub, slug), { recursive: true });
    await writeFile(path.join(pub, slug, 'index.html'), xpPage(slug, t, dsc, slug, c));
  }
  return pages.length + catPages.length;
}
