// Generates the Glass edition's standalone pages (/store/ and one per category,
// e.g. /students/) from sites/glass/public/index.html, so nav, footer, bag and
// detail sheet stay identical to the home page. Called by build.mjs for glass.
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

const SITE = 'https://devdeals.site';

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
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@wojakthedev">
<meta property="og:site_name" content="DevDeals">
<meta property="og:locale" content="en_US">
<meta property="og:image" content="https://devdeals.site/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="DevDeals: free AI credits, open models and dev perks in one store">
<meta name="twitter:image" content="https://devdeals.site/og-image.png">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${SITE}/${slug}/">
<meta property="og:url" content="${SITE}/${slug}/">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/css/glass.css">
<script>window.DD_SITE = 'glass';</script>
<script src="/data/deals.js" defer></script>
<script src="/js/core.js" defer></script>
<script src="/js/app.js" defer></script>
<script src="/js/gate.js" defer></script>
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

  /* ---------- one static page per deal: devdeals.site/<slug> ---------- */
  // Cloudflare Pages serves /<slug>.html at /<slug>, so the URL stays clean.
  for (const f of await readdir(pub)) {
    if (f.endsWith('.html') && f !== 'index.html' && f !== '404.html') await rm(path.join(pub, f));
  }
  const hex = c => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#8B7CF6');
  const vars = d => `--c1:${hex(d.color)};--c2:${hex(d.color2 || d.color)}`;
  const catOf = id => data.cats.find(c => c.id === id) || { label: '', slug: 'store' };
  const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const safe = u => (/^https?:\/\//i.test(u || '') ? u : '#');
  const fmt = iso => { const t = Date.parse(iso); return isFinite(t) ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : ''; };
  const icon = (d, size, cls = 'dd-ico') => {
    const p = d.icon && data.icons && data.icons[d.icon];
    if (p) return `<svg class="${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false"><path fill="currentColor" d="${p}"/></svg>`;
    if (d.logo) return `<img class="${cls} dd-logo" src="${esc(d.logo)}" width="${size}" height="${size}" alt="" decoding="async">`;
    return `<span class="${cls} dd-mono" aria-hidden="true">${esc(d.mono || d.brand.slice(0, 2))}</span>`;
  };
  const OUT = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
  const byCat = {};
  for (const d of data.deals) (byCat[d.cat] ||= []).push(d);
  const rank = d => (d.hot ? 2 : 0) + (d.premium ? 3 : 0) + Math.min(d.usd || 0, 100000) / 100000;
  for (const k in byCat) byCat[k].sort((a, b) => rank(b) - rank(a));

  const dealPage = d => {
    const c = catOf(d.cat);
    const kind = (data.kinds && data.kinds[d.kind]) || '';
    const value = [d.value, d.valueNote].filter(Boolean).join(' ');
    const title = `${d.name}: ${value} · DevDeals`;
    const desc = `${d.pitch} ${d.card === false ? 'No card needed. ' : ''}How to claim it, the catch, and the official link. Checked ${fmt(data.updated)}.`;
    const url = `${SITE}/${d.slug}`;
    const tags = [kind && `<span class="tag">${esc(kind)}</span>`,
      d.card === false ? '<span class="tag ok">No card needed</span>' : d.card === true ? '<span class="tag">Card required</span>' : '<span class="tag">Card: check the provider</span>',
      d.expires && `<span class="tag">Ends ${esc(fmt(d.expires))}</span>`,
      d.isNew && '<span class="tag new">New this week</span>'].filter(Boolean).join('');
    const related = (byCat[d.cat] || []).filter(x => x.id !== d.id).slice(0, 8);
    const ld = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'DevDeals', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: c.label, item: `${SITE}/${c.slug}/` },
        { '@type': 'ListItem', position: 3, name: d.name, item: url }
      ]
    };
    const ldAll = d.run?.faq ? [ld, { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: d.run.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : ld;
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#F2F1EE">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(d.pitch)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@wojakthedev">
<meta property="og:site_name" content="DevDeals">
<meta property="og:locale" content="en_US">
<meta property="og:image" content="https://devdeals.site/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="DevDeals: free AI credits, open models and dev perks in one store">
<meta name="twitter:image" content="https://devdeals.site/og-image.png">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/css/glass.css">
<script type="application/ld+json">${JSON.stringify(ldAll).replace(/</g, '\\u003c')}</script>
<script>window.DD_SITE = 'glass';</script>
<script src="/data/deals.js" defer></script>
<script src="/js/core.js" defer></script>
<script src="/js/app.js" defer></script>
<script src="/js/gate.js" defer></script>
</head>
<body class="is-deal" data-deal-page="${esc(d.id)}">
<a class="skip" href="#deal">Skip to the deal</a>

${bg}
${header}
<main class="dp" id="deal">
  <nav class="xp-crumbs dp-crumbs" aria-label="Breadcrumb"><a href="/">DevDeals</a><span aria-hidden="true">/</span><a href="/${c.slug}/">${esc(c.label)}</a><span aria-hidden="true">/</span><b>${esc(d.brand)}</b></nav>
  <article class="sheet-panel dp-panel" style="${vars(d)}">
    <div class="sh-hero">
      <span class="sh-icon">${icon(d, 74)}</span>
      ${(d.perks || []).slice(0, 3).map((p, i) => `<span class="sh-pill p${i + 1}">${esc(p)}</span>`).join('')}
    </div>
    <div class="sh-body">
      <p class="sh-meta">${esc(d.brand)} · ${esc(c.label)}</p>
      <h1>${esc(d.name)}</h1>
      <div class="sh-price"><b>${esc(d.value)}</b><span>${esc(d.valueNote || '')}</span></div>
      <p class="sh-pitch">${esc(d.pitch)}</p>
      <div class="sh-tags">${tags}</div>
      <p class="sh-details">${esc(d.details)}</p>
      ${(d.perks || []).length ? `<h2 class="dp-h">What you get</h2><ul class="dp-perks">${d.perks.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      <h2 class="dp-h">How to claim</h2>
      <ol class="sh-steps">${(d.steps || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      ${d.code ? `<div class="sh-code"><span>Code</span><code>${esc(d.code)}</code><button type="button" class="btn btn-glass btn-sm" data-action="copy-code" data-code="${esc(d.code)}">Copy</button></div>` : ''}
      ${runHtml(d)}
      <p class="sh-src">${d.src ? `Source: <a href="${esc(safe(d.srcUrl || d.url))}" target="_blank" rel="noopener">${esc(d.src)}</a> · ` : ''}checked ${esc(fmt(data.updated))}</p>
      <div class="sh-actions">
        <button type="button" class="btn btn-dark" data-action="grab" data-id="${esc(d.id)}" aria-pressed="false" data-on="In your bag" data-off="Add to bag" aria-label="Grab ${esc(d.name)}">${PLUS}<span>Add to bag</span></button>
        <a class="btn btn-glass" href="${esc(safe(d.url))}" target="_blank" rel="noopener" data-action="claim-link" data-id="${esc(d.id)}">Claim on ${esc(hostOf(d.url))}${OUT}</a>
      </div>
    </div>
  </article>
${related.length ? `  <section class="dp-more" aria-labelledby="dp-more-h">
    <header class="dp-more-head"><h2 id="dp-more-h">More <em>${esc(c.label)}</em></h2><a class="btn btn-glass btn-sm" href="/${c.slug}/">See all ${(byCat[d.cat] || []).length}</a></header>
    <ul class="dp-rel">${related.map(x => `
      <li><a href="/${x.slug}" style="${vars(x)}"><span class="dp-rel-ico">${icon(x, 22)}</span><span class="dp-rel-t"><b>${esc(x.name)}</b><small>${esc(x.brand)}</small></span><span class="dp-rel-v">${esc(x.value)}</span></a></li>`).join('')}
    </ul>
  </section>` : ''}
</main>
${tail}</body>
</html>
`;
  };
  // "How to run it" for model deals (chat online / free API / download / one command, plus full guides)
  const KIND = { web: 'Chat online', api: 'Free API', dl: 'Download', cmd: 'One command' };
  const copyBtn = t => `<button type="button" class="btn btn-glass btn-sm" data-action="copy-code" data-code="${esc(t)}">Copy</button>`;
  const runHtml = d => {
    const r = d.run; if (!r) return '';
    const way = w => w[0] === 'cmd'
      ? `<li class="dp-way"><div class="dp-way-h"><b>${esc(w[1])}</b><span class="dp-kind">${KIND.cmd}</span></div><div class="dp-cmd"><code>${esc(w[2])}</code>${copyBtn(w[2])}</div></li>`
      : `<li class="dp-way"><div class="dp-way-h"><b>${esc(w[1])}</b><span class="dp-kind">${KIND[w[0]] || 'Open'}</span><a href="${esc(safe(w[2]))}" target="_blank" rel="noopener nofollow">Open${OUT}</a></div></li>`;
    const prov = p => `<li class="dp-way"><div class="dp-way-h"><b>${esc(p.name)}</b>${p.badge ? `<span class="dp-kind">${esc(p.badge)}</span>` : ''}${p.url ? `<a href="${esc(safe(p.url))}" target="_blank" rel="noopener nofollow">Open${OUT}</a>` : ''}</div>${p.text ? `<p>${esc(p.text)}</p>` : ''}${p.base ? `<div class="dp-cmd"><span>Base URL</span><code>${esc(p.base)}</code>${copyBtn(p.base)}</div>` : ''}${p.model ? `<div class="dp-cmd"><span>Model</span><code>${esc(p.model)}</code>${copyBtn(p.model)}</div>` : ''}${p.cmd ? `<div class="dp-cmd"><span>Command</span><code>${esc(p.cmd)}</code>${copyBtn(p.cmd)}</div>` : ''}</li>`;
    let h = '<section class="dp-run" aria-label="How to run it"><h2 class="dp-h">How to run it</h2>';
    const facts = [['Made by', r.by], r.size && ['Size', r.size], ...(r.facts || [])].filter(Boolean);
    h += `<dl class="dp-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
    if (r.about) h += r.about.map(p => `<p class="sh-details">${esc(p)}</p>`).join('');
    h += `<h3 class="dp-h3">Free ways to use it</h3><ul class="dp-ways">${(r.free || []).length ? r.free.map(prov).join('') : r.ways.map(way).join('')}</ul>`;
    if (r.free && r.ways.some(w => w[0] === 'cmd')) h += `<ul class="dp-ways">${r.ways.filter(w => w[0] === 'cmd').map(way).join('')}</ul>`;
    const dl = r.ways.find(w => w[0] === 'dl' && /huggingface\.co|ollama\.com/.test(w[2]));
    if (dl && !r.steps) h += `<h3 class="dp-h3">Run it on your computer</h3><ol class="sh-steps">
<li><span><b>Install a local runner.</b> <a href="https://lmstudio.ai" target="_blank" rel="noopener">LM Studio</a> (point and click) or <a href="https://ollama.com" target="_blank" rel="noopener">Ollama</a> (command line). Both are free.</span></li>
<li><span><b>Get the weights.</b> Search for <code>${esc(d.name.replace(/\s*\(Uncensored\)$/, ''))}</code> in LM Studio, or open the <a href="${esc(safe(dl[2]))}" target="_blank" rel="noopener nofollow">${esc(dl[1])}</a> link and pick a GGUF build.</span></li>
<li><span><b>Pick a size that fits.</b> A Q4 GGUF needs roughly 0.6 GB of GPU memory or RAM per billion parameters, so a 27B model wants about 16 GB and a 9B model about 6 GB.</span></li>
<li><span><b>Chat or call it like an API.</b> LM Studio serves an OpenAI-compatible API at <code>http://localhost:1234/v1</code>, and Ollama at <code>http://localhost:11434/v1</code>.</span></li></ol>`;
    if (r.steps) h += `<h3 class="dp-h3">Set up the free API</h3><ol class="sh-steps">${r.steps.map(([a, b]) => `<li><span><b>${esc(a)}.</b> ${esc(b)}</span></li>`).join('')}</ol>`;
    if (r.code) h += `<h3 class="dp-h3">Try it</h3><div class="dp-pre"><pre><code>${esc(r.code)}</code></pre>${copyBtn(r.code)}</div>`;
    if (r.limits) h += `<h3 class="dp-h3">Limits</h3><ul class="dp-list">${r.limits.map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ul>`;
    if (r.faq) h += `<h3 class="dp-h3">FAQ</h3><div class="dp-faq">${r.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
    return h + '<p class="dp-note">Free offers change often, so check the provider before you rely on one.</p></section>';
  };

  let dealCount = 0;
  for (const d of data.deals) {
    await writeFile(path.join(pub, d.slug + '.html'), dealPage(d));
    dealCount++;
  }

  // sitemap.xml for every page on devdeals.site
  const today = data.updated;
  const urls = ['/', '/explore/', '/store/', ...catPages.map(p => `/${p[0]}/`), ...data.deals.map(d => '/' + d.slug)];
  await writeFile(path.join(pub, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);

  // llms.txt (llmstxt.org) + llms-full.txt: plain-markdown map of the site for AI assistants
  const line = d => `- [${d.name}](${SITE}/${d.slug}): ${[d.value, d.valueNote].filter(Boolean).join(' ')}. ${String(d.pitch || '').replace(/\s+/g, ' ').trim()}`;
  const inCat = id => data.deals.filter(d => d.cat === id);
  const hot = arr => [...arr].sort((a, b) => (b.hot ? 1 : 0) - (a.hot ? 1 : 0) || (b.usd || 0) - (a.usd || 0));
  const intro = `# DevDeals

> DevDeals (${SITE}) is a free, curated store of ${data.deals.length.toLocaleString('en-US')} developer deals: free AI API tiers and credit grants, open-weight models, free GPU and cloud credits, free hosting and databases, free servers, dev tools, student offers and startup programs. Every deal has its own page with the value, what you get, how to claim it and a link to the official provider. Last checked ${data.updated}.

Each deal page lives at ${SITE}/<deal-slug> and links only to the provider's official site. Prices and limits change; confirm on the provider's page before relying on a figure.

## Main pages

- [Home](${SITE}/): featured and premium deals
- [Store](${SITE}/store/): every deal, filterable and sortable
- [Explore](${SITE}/explore/): browse all deals by category
- [Sitemap](${SITE}/sitemap.xml): every URL on the site
- [Full deal list for LLMs](${SITE}/llms-full.txt): every deal as one markdown line

## Categories

${data.cats.map(c => `- [${c.label}](${SITE}/${c.slug}/): ${c.blurb || ''} (${inCat(c.id).length} deals)`).join('\n')}
`;
  const top = data.cats.map(c => { const a = hot(inCat(c.id)).slice(0, 12); return a.length ? `## Top ${c.label}\n\n${a.map(line).join('\n')}` : ''; }).filter(Boolean).join('\n\n');
  await writeFile(path.join(pub, 'llms.txt'), `${intro}\n${top}\n\n## Optional\n\n- [X / Twitter](https://x.com/wojakthedev): new deal announcements\n- [Telegram](https://t.me/WojakDevAI): deal alerts\n`);
  const full = data.cats.map(c => { const a = hot(inCat(c.id)); return a.length ? `## ${c.label} (${a.length})\n\n${a.map(line).join('\n')}` : ''; }).filter(Boolean).join('\n\n');
  await writeFile(path.join(pub, 'llms-full.txt'), `${intro}\n${full}\n`);

  return pages.length + catPages.length + dealCount;
}
