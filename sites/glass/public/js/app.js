/* DevDeals · Glass edition UI */
(function () {
  'use strict';
  const DD = window.DD;
  if (!DD) return;
  document.documentElement.classList.add('js');

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = DD.esc;
  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
  const PAGE_CAT = document.body.dataset.pageCat || '';  // set on /store/ ('all'), category pages and /explore/
  const IS_PAGE = !!PAGE_CAT;
  const IS_EXPLORE = document.body.hasAttribute('data-explore');
  // the server-rendered (keyword) title, h1 and blurb, kept while the page shows its own category
  const XP0 = IS_EXPLORE ? { cat: document.body.dataset.xpCat, tag: document.body.dataset.xpTag || '', title: document.title, h1: document.querySelector('[data-xp-title]')?.textContent, blurb: document.querySelector('[data-xp-blurb]')?.textContent } : null;
  const PAGE = IS_EXPLORE ? 48 : IS_PAGE ? 24 : 12;
  const pageHref = id => '/' + (((DD.cat(id) || {}).slug) || 'store') + '/';

  const ICON = {
    plus: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
    out: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  };

  const state = { cat: PAGE_CAT || 'all', kind: 'all', q: '', sort: 'hot', noCard: false, limit: PAGE };

  const hex = c => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#8E7BFF');
  const vars = d => `--c1:${hex(d.color)};--c2:${hex(d.color2 || d.color)}`;
  const catLabel = id => (DD.cat(id) || {}).label || '';
  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : '#');
  const pad2 = n => String(n).padStart(2, '0');

  /* ---------- toasts ---------- */
  function toast(msg, action) {
    const box = $('[data-toasts]');
    const t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
    let gone = false;
    const dismiss = () => { if (gone) return; gone = true; t.classList.add('out'); setTimeout(() => t.remove(), 320); };
    if (action) t.querySelector('button').addEventListener('click', () => { action.fn(); dismiss(); });
    box.appendChild(t);
    while (box.children.length > 3) box.firstElementChild.remove();
    setTimeout(dismiss, 4200);
  }

  /* ---------- stats ---------- */
  function renderStats() {
    const s = DD.stats();
    $$('[data-stat="deals"]').forEach(el => { el.textContent = s.deals; });
    $$('[data-stat="updated"]').forEach(el => { el.textContent = s.updatedLabel; });
    const scope = IS_PAGE ? DD.filter({ cat: PAGE_CAT }) : DD.deals;
    const map = {
      usd: [s.totalUsd, n => DD.money(Math.round(n))],
      nocard: [s.noCard],
      open: [s.open],
      fresh: [s.fresh],
      'page-n': [scope.length],
      'page-usd': [scope.reduce((t, d) => t + (d.usd || 0), 0), n => DD.money(Math.round(n))],
      'page-nocard': [scope.filter(d => d.card === false).length],
      'page-new': [scope.filter(d => d.isNew).length]
    };
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        const [to, fmt] = map[en.target.dataset.count];
        DD.countUp(en.target, to, fmt ? { fmt } : undefined);
      });
    }, { threshold: 0.4 });
    $$('[data-count]').forEach(el => {
      const m = map[el.dataset.count];
      if (!m) return;
      el.textContent = m[1] ? m[1](0) : '0';
      io.observe(el);
    });
  }

  /* ---------- grab button state ---------- */
  function grabInner(el, on) {
    if (el.dataset.on) el.innerHTML = (on ? ICON.check : ICON.plus) + `<span>${esc(on ? el.dataset.on : el.dataset.off)}</span>`;
    else el.innerHTML = on ? ICON.check : ICON.plus;
  }
  function syncGrab() {
    $$('[data-action="grab"]').forEach(el => {
      const on = DD.bag.has(el.dataset.id);
      if (el.getAttribute('aria-pressed') !== String(on)) { el.setAttribute('aria-pressed', String(on)); grabInner(el, on); }
    });
    $$('.card[data-id]').forEach(c => c.classList.toggle('is-in', DD.bag.has(c.dataset.id)));
    $$('[data-bag-count]').forEach(el => { el.textContent = DD.bag.count(); });
  }
  const grabBtn = (d, cls, labels) => {
    const on = DD.bag.has(d.id);
    const lab = labels ? ` data-on="${labels[0]}" data-off="${labels[1]}"` : '';
    const inner = labels ? (on ? ICON.check : ICON.plus) + `<span>${on ? labels[0] : labels[1]}</span>` : (on ? ICON.check : ICON.plus);
    return `<button type="button" class="${cls}" data-action="grab" data-id="${d.id}" aria-pressed="${on}"${lab} aria-label="${on ? 'Remove' : 'Grab'} ${esc(d.name)}">${inner}</button>`;
  };

  /* ---------- hero tiles ---------- */
  function renderTiles() {
    const want = ['openai-pro-credits', 'hostinger-20-off', 'gemini-api'];
    let picks = want.map(DD.get).filter(Boolean);
    if (picks.length < 3) picks = picks.concat(DD.filter({ sort: 'hot' }).filter(d => !picks.includes(d)).slice(0, 3 - picks.length));
    const box = $('[data-hero-tiles]');
    if (!box) return;
    box.innerHTML = picks.map(d => `
      <div class="tile glass" style="${vars(d)}">
        <button type="button" class="tile-main" data-action="open" data-id="${d.id}" aria-label="View ${esc(d.name)}">
          <span class="tile-ico">${DD.iconSVG(d, 22)}</span>
          <span class="tile-text"><b>${esc(d.brand)}</b><small>${esc(d.valueNote || DD.kinds[d.kind])}</small></span>
          <span class="tile-val">${esc(d.value)}</span>
        </button>
        ${grabBtn(d, 'tile-add')}
      </div>`).join('');
  }

  /* ---------- brand marquee ---------- */
  function renderBrands() {
    if (!$('[data-brands]')) return;
    const seen = new Set();
    const items = [];
    for (const d of DD.filter({ sort: 'value' })) {
      const name = d.brand.replace(/\s*\(.*\)$/, '');
      if (!d.icon || !DD.data.icons[d.icon] || seen.has(d.icon) || seen.has(name)) continue;
      seen.add(d.icon); seen.add(name);
      items.push(`<span>${DD.iconSVG(d, 20)}${esc(name)}</span>`);
    }
    const html = items.slice(0, 24).join('');
    $('[data-brands]').innerHTML = html + html.replace(/<span>/g, '<span aria-hidden="true">');
  }

  /* ---------- top picks (premium cards) ---------- */
  function pickList() {
    const seen = new Set();
    const out = [];
    // Partner (premium) deals always lead the rail.
    for (const d of DD.deals) if (d.premium) out.push(d);
    const pool = DD.deals.filter(d => d.hot && !d.premium).sort((a, b) => (b.isNew - a.isNew) || (b.usd - a.usd));
    for (const d of pool) {
      const key = d.brand.split(' ')[0];
      if (seen.has(key)) continue;
      seen.add(key); out.push(d);
      if (out.length >= 10 + out.filter(x => x.premium).length) break;
    }
    return out;
  }
  function pcard(d, i) {
    const exp = d.expires ? d.expires.slice(5, 7) + '/' + d.expires.slice(2, 4) : 'No expiry';
    return `<article class="slide" style="${vars(d)}">
      <div class="pcard" data-tilt>
        ${DD.markSVG(260, 'pcard-mark')}
        <div class="pcard-top"><span class="pcard-logo">${DD.markSVG(18, 'pcard-logo-mark')}DEVDEALS</span><span class="pcard-kind">${esc(DD.kinds[d.kind])}</span></div>
        <div class="pcard-chip" aria-hidden="true"></div>
        <div class="pcard-value${d.value.length > 5 ? ' is-long' : ''}">${esc(d.value)}</div>
        <div class="pcard-note">${esc(d.valueNote || '')}</div>
        <div class="pcard-bottom">
          <span><small>Holder</small>${esc(d.brand)}</span>
          <span><small>Valid thru</small>${esc(exp)}</span>
          <span class="pcard-brand-ico">${DD.iconSVG(d, 20)}</span>
        </div>
      </div>
      <div class="slide-cap">
        <p class="slide-num">N° ${pad2(i + 1)}${d.isNew ? ' · <span>New this week</span>' : ''}</p>
        <h3>${esc(d.name)}</h3>
        <p>${esc(d.pitch)}</p>
        <div class="slide-actions">
          ${grabBtn(d, 'btn btn-dark btn-sm', ['In bag', 'Grab'])}
          <button type="button" class="btn btn-glass btn-sm" data-action="open" data-id="${d.id}">Details</button>
        </div>
      </div>
    </article>`;
  }
  function renderPicks() {
    const rail = $('[data-picks]');
    if (!rail) return;
    rail.innerHTML = pickList().map(pcard).join('');
    const prev = $('[data-rail="-1"]'), next = $('[data-rail="1"]');
    const upd = () => {
      const max = rail.scrollWidth - rail.clientWidth - 4;
      prev.disabled = rail.scrollLeft <= 4;
      next.disabled = rail.scrollLeft >= max;
    };
    [prev, next].forEach(b => b.addEventListener('click', () => {
      const s = rail.querySelector('.slide');
      const w = s ? s.getBoundingClientRect().width + 26 : 320;
      rail.scrollBy({ left: Number(b.dataset.rail) * w * 2, behavior: DD.reducedMotion() ? 'auto' : 'smooth' });
    }));
    rail.addEventListener('scroll', upd, { passive: true });
    addEventListener('resize', upd);
    upd();

    if (DD.reducedMotion() || matchMedia('(hover: none)').matches) return;
    rail.addEventListener('pointermove', e => {
      const c = e.target.closest('[data-tilt]');
      if (!c) return;
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--ry', ((x - 0.5) * 16).toFixed(2) + 'deg');
      c.style.setProperty('--rx', ((0.5 - y) * 12).toFixed(2) + 'deg');
      c.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      c.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    });
    rail.addEventListener('pointerout', e => {
      const c = e.target.closest('[data-tilt]');
      if (c && !c.contains(e.relatedTarget)) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); }
    });
  }

  /* ---------- store ---------- */
  const CAT_ICON = {
    all: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    'ai-api': '<path d="M14 4l-4 16M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
    open: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
    coding: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4.3 4.3 0 0 1-.5 8.5z"/>',
    stack: '<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6"/>',
    server: '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M8 7.5h.01M8 16.5h.01"/>',
    student: '<path d="M2.5 9L12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v4.5c0 1.3 2.5 2.8 5.5 2.8s5.5-1.5 5.5-2.8V11M21.5 9v5"/>',
    startup: '<path d="M12 15l-3-3c1.5-4.5 4.5-7.5 10-8-.5 5.5-3.5 8.5-8 10z"/><path d="M9 12l-4 .5 2.5-3.5H11M12 15l-.5 4 3.5-2.5V13M6 18l-2 2"/>',
    perk: '<path d="M20 12l-8 8-8.5-8.5V4H11z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
    tools: '<path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17v3h3l5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.3-.5-.5-2.3z"/>',
    apis: '<path d="M8 4H6a2 2 0 0 0-2 2v4l-2 2 2 2v4a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v4l2 2-2 2v4a2 2 0 0 1-2 2h-2"/>',
    work: '<rect x="3.5" y="7" width="17" height="12.5" rx="2"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3.5 12.5h17"/>',
    saved: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>'
  };
  const catIco = (id, size = 18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${CAT_ICON[id] || CAT_ICON.all}</svg>`;
  function renderSideCats() {
    const counts = DD.counts();
    const rows = [{ id: 'all', label: 'All deals' }, ...DD.cats].map(c =>
      `<button type="button" class="xp-cat" data-cat="${c.id}" aria-pressed="${state.cat === c.id}">${catIco(c.id)}<span>${esc(c.label)}</span><b>${counts[c.id] || 0}</b></button>`);
    rows.push(`<button type="button" class="xp-cat" data-cat="saved" aria-pressed="${state.cat === 'saved'}">${catIco('saved')}<span>Saved</span><b>${DD.saved.count()}</b></button>`);
    $('[data-cats]').innerHTML = rows.join('');
  }
  function renderCats() {
    if (IS_EXPLORE) { renderSideCats(); return; }
    const counts = DD.counts();
    const cats = [{ id: 'all', label: 'All deals' }, ...DD.cats];
    // Each category is its own page. The current page's chip toggles back from Saved.
    let html = cats.map(c => (IS_PAGE && c.id === PAGE_CAT)
      ? `<button type="button" class="cat" data-cat="${c.id}" aria-pressed="${state.cat === c.id}" aria-current="page">${esc(c.label)}<b>${counts[c.id] || 0}</b></button>`
      : `<a class="cat" href="${pageHref(c.id)}">${esc(c.label)}<b>${counts[c.id] || 0}</b></a>`).join('');
    const nSaved = DD.saved.count();
    if (nSaved) html += `<button type="button" class="cat saved" data-cat="saved" aria-pressed="${state.cat === 'saved'}">Saved<b>${nSaved}</b></button>`;
    const box = $('[data-cats]');
    if (!box) return;
    box.innerHTML = html;
    const cur = $('[aria-current="page"]', box);
    if (cur) box.scrollLeft = Math.max(0, cur.offsetLeft - box.offsetLeft - 24);
  }
  function renderKinds() {
    const tabs = $('[data-kind-tabs]');
    if (tabs) {
      const used = new Set(DD.deals.map(d => d.kind));
      tabs.innerHTML = [['all', 'All'], ...Object.entries(DD.kinds).filter(([k]) => used.has(k))]
        .map(([k, v]) => `<button type="button" data-action="kind" data-kind="${k}" aria-pressed="${state.kind === k}">${esc(v)}</button>`).join('');
    }
    const sel = $('[data-store-kind]');
    if (!sel) return;
    sel.innerHTML = '<option value="all">All types</option>' + Object.entries(DD.kinds).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
  }
  function currentList() {
    if (state.cat === 'saved') return DD.filter({ ...state, cat: 'all' }).filter(d => DD.saved.has(d.id));
    let list = DD.filter(state);
    // Holiday and lifetime pages collect offers from every category.
    if (XP0 && state.cat === XP0.cat && ['christmas', 'new-year-sale', 'lifetime'].includes(XP0.tag)) list = DD.filter({ ...state, cat: 'all' });
    return XP0 && XP0.tag && state.cat === XP0.cat ? list.filter(d => (d.tags || []).includes(XP0.tag) && !(DD.daysLeft(d) < 0)) : list;
  }
  function xpCardHTML(d, i) {
    const dot = d.card === false ? 'ok' : d.card === true ? 'need' : '';
    const note = d.card === false ? 'No card' : d.card === true ? 'Card needed' : '';
    const sub = d.brand && d.brand !== d.name ? d.brand : catLabel(d.cat);
    const flag = d.hot ? '<span class="xp-flag hot">Hot</span>' : d.isNew ? '<span class="xp-flag">New</span>' : '';
    return `<article class="card xp-card k-${esc(d.kind)}${DD.bag.has(d.id) ? ' is-in' : ''}" style="${vars(d)};animation-delay:${Math.min(i % PAGE, 15) * 18}ms" data-id="${d.id}">
      <button type="button" class="card-open" data-action="open" data-id="${d.id}" aria-label="View ${esc(d.name)}"></button>
      <div class="xp-card-top">
        <span class="xp-ico">${DD.iconSVG(d, 22)}${flag}</span>
        <div class="xp-card-t">
          <h3><span>${esc(d.name)}</span></h3>
          <p>${esc(sub)}${note ? `<span class="xp-cn"><i class="xp-dot ${dot}" aria-hidden="true"></i>${note}</span>` : ''}</p>
        </div>
        ${grabBtn(d, 'xp-grab')}
      </div>
      <p class="xp-desc">${esc(d.pitch)}</p>
      <div class="xp-foot">
        <span class="xp-val"><b>${esc(d.value)}</b>${d.valueNote ? `<span>${esc(d.valueNote)}</span>` : ''}</span>
        <span class="xp-badge">${esc(DD.kinds[d.kind] || '')}</span>
      </div>
    </article>`;
  }
  /* ---------- home: premium partner deals ---------- */
  function renderPremium() {
    const box = $('[data-premium]');
    if (!box) return;
    const list = DD.deals.filter(d => d.premium);
    box.closest('section').hidden = !list.length;
    box.classList.toggle('is-one', list.length === 1);
    box.innerHTML = list.map(d => `<article class="prem-card" style="${vars(d)}">
      <div class="prem-side">
        <span class="prem-tag">★ Premium</span>
        <span class="prem-ico">${DD.iconSVG(d, 34)}</span>
        <p class="prem-brand">${esc(d.brand || d.name)}</p>
        <p class="prem-val"><b>${esc(d.value)}</b><span>${esc(d.valueNote || '')}</span></p>
      </div>
      <div class="prem-body">
        <h3>${esc(d.name)}</h3>
        <p class="prem-desc">${esc(d.details || d.pitch)}</p>
        <ul class="prem-perks">${(d.perks || []).slice(0, 3).map(p => `<li>${esc(p)}</li>`).join('')}</ul>
        <div class="prem-actions">
          ${d.code ? `<button type="button" class="prem-code" data-action="copy-code" data-code="${esc(d.code)}" aria-label="Copy code ${esc(d.code)}"><span>Code</span><code>${esc(d.code)}</code>${ICON.copy}</button>` : ''}
          <a class="btn btn-dark prem-go" href="${esc(safeUrl(d.url))}" target="_blank" rel="noopener sponsored">Get ${esc(d.value)} off <span aria-hidden="true">↗</span></a>
          <button type="button" class="prem-more" data-action="open" data-id="${d.id}">Details</button>
        </div>
        <p class="prem-note">Partner offer · referral link</p>
      </div>
    </article>`).join('');
  }
  /* ---------- home: explore preview ---------- */
  let xphCat = 'all';
  function renderXpHome() {
    const grid = $('[data-xph-grid]');
    if (!grid) return;
    const counts = DD.counts();
    $('[data-xph-cats]').innerHTML = [{ id: 'all', label: 'All deals' }, ...DD.cats].map(c =>
      `<button type="button" class="xp-cat" data-action="xph-cat" data-xcat="${c.id}" aria-pressed="${xphCat === c.id}">${catIco(c.id)}<span>${esc(c.label)}</span><b>${counts[c.id] || 0}</b></button>`).join('');
    const c = DD.cat(xphCat);
    const list = DD.filter({ cat: xphCat, sort: 'hot' });
    grid.innerHTML = list.slice(0, 6).map(xpCardHTML).join('');
    $('[data-xph-title]').textContent = c ? c.label : 'All deals';
    $('[data-xph-blurb]').textContent = c ? c.blurb : 'Every deal in DevDeals.';
    $('[data-xph-n]').textContent = list.length + ' listed';
    $('[data-xph-ico]').innerHTML = catIco(xphCat, 24);
    const href = '/explore/' + (c ? '?cat=' + c.slug : '');
    $('[data-xph-open]').href = href;
    const more = $('[data-xph-more]');
    more.href = href;
    more.textContent = list.length > 6 ? `See all ${list.length} ${c ? c.label.toLowerCase() : 'deals'} in Explore` : 'Open Explore';
  }
  function cardHTML(d, i) {
    if (IS_EXPLORE) return xpCardHTML(d, i);
    const inBag = DD.bag.has(d.id);
    const saved = DD.saved.has(d.id);
    const n = DD.daysLeft(d);
    const flags = [];
    if (d.isNew) flags.push('<span class="flag new">New</span>');
    else if (d.hot) flags.push('<span class="flag hot">Hot</span>');
    if (n != null && n >= 0 && n <= 30) flags.push(`<span class="flag end">${esc(DD.expiryLabel(d))}</span>`);
    return `<article class="card${inBag ? ' is-in' : ''}" style="${vars(d)};animation-delay:${Math.min(i, 11) * 35}ms" data-id="${d.id}">
      <button type="button" class="card-open" data-action="open" data-id="${d.id}" aria-label="View ${esc(d.name)}"></button>
      <div class="card-top">
        <span class="card-kind">${esc(DD.kinds[d.kind])}</span>
        <button type="button" class="card-save" data-action="save" data-id="${d.id}" aria-pressed="${saved}" aria-label="Save ${esc(d.name)}">${ICON.heart}</button>
        <span class="card-ico">${DD.iconSVG(d, 38)}</span>
        <span class="card-flags">${flags.join('')}</span>
      </div>
      <div class="card-body">
        <p class="card-brand">${esc(d.brand)}</p>
        <h3 class="card-name">${esc(d.name)}</h3>
        <p class="card-pitch">${esc(d.pitch)}</p>
        <div class="card-foot">
          <p class="card-val">${esc(d.value)}<small>${esc(d.valueNote || DD.kinds[d.kind])}</small></p>
          ${grabBtn(d, 'grab')}
        </div>
      </div>
    </article>`;
  }
  function renderGrid(keepLimit) {
    if (!$('[data-grid]')) return;
    if (!keepLimit) state.limit = PAGE;
    const list = currentList();
    const shown = list.slice(0, state.limit);
    $('[data-grid]').innerHTML = shown.length ? shown.map(cardHTML).join('') : `
      <div class="empty glass">
        <h3>No deals match that.</h3>
        <p>Try another category, clear the search, or switch off “No card”.</p>
        <button type="button" class="btn btn-dark" data-action="reset">Reset filters</button>
      </div>`;
    const more = $('[data-more]');
    const left = list.length - state.limit;
    more.hidden = left <= 0;
    more.textContent = `Show ${Math.min(PAGE, Math.max(left, 0))} more`;
    $('[data-store-count]').textContent = `${list.length} deal${list.length === 1 ? '' : 's'}`;
    const c = DD.cat(state.cat);
    const blurb = $('[data-cat-blurb]');
    if (blurb) blurb.textContent = c ? c.blurb : state.cat === 'saved' ? 'Deals you hearted. Saved in this browser.' : 'Everything we track, in one shelf. Filter by what you build.';
    $$('[data-cat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === state.cat)));
    $$('[data-kind]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === state.kind)));
    if (IS_EXPLORE) renderExploreHead(list.length);
  }
  function renderExploreHead(n) {
    const c = DD.cat(state.cat);
    const label = c ? c.label : state.cat === 'saved' ? 'Saved' : 'All deals';
    const own = XP0 && state.cat === XP0.cat;
    $('[data-xp-title]').textContent = own ? XP0.h1 : label;
    $('[data-xp-crumb]').textContent = label;
    $('[data-xp-ico]').innerHTML = catIco(state.cat, 24);
    $('[data-xp-blurb]').textContent = own ? XP0.blurb : c ? c.blurb : state.cat === 'saved' ? 'Deals you hearted, saved in this browser.' : 'Every deal in DevDeals.';
    $('[data-xp-n]').textContent = n + ' listed';
    $('[data-store-q]').placeholder = `Filter ${label.toLowerCase()}…`;
    document.title = own ? XP0.title : state.cat === 'all' ? `All ${DD.deals.length} developer deals · DevDeals` : `${label}: ${n} developer deals · DevDeals`;
    const p = new URLSearchParams(location.search);
    let path = location.pathname;
    if (path.startsWith('/explore')) {
      if (state.cat === 'all') p.delete('cat'); else p.set('cat', c ? c.slug : state.cat);
    } else {
      // each category has its own page: keep the address on it
      path = XP0 && XP0.tag && state.cat === XP0.cat ? location.pathname : c ? `/${c.slug}/` : '/store/';
      p.delete('cat');
      if (state.cat === 'saved') p.set('saved', '1'); else p.delete('saved');
      $$('.nav-links a').forEach(a => { if (a.getAttribute('href') === path) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    }
    if (state.kind === 'all') p.delete('kind'); else p.set('kind', state.kind);
    if (state.q) p.set('q', state.q); else p.delete('q');
    const qs = p.toString();
    history.replaceState(null, '', path + (qs ? '?' + qs : '') + location.hash);
  }
  function setCat(cat) {
    state.cat = cat;
    renderGrid();
    if (IS_EXPLORE) {
      const m = $('#store');
      if (m && m.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: DD.reducedMotion() ? 'auto' : 'smooth' });
      document.documentElement.classList.remove('xp-menu');
    }
  }
  function goStore() {
    const el = $('#store');
    if (el) el.scrollIntoView({ behavior: DD.reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }
  function syncControls() {
    $('[data-store-q]').value = state.q;
    $('[data-store-sort]').value = state.sort;
    const ks = $('[data-store-kind]'); if (ks) ks.value = state.kind;
    $('[data-store-nocard]').checked = state.noCard;
  }

  /* ---------- drops ---------- */
  function renderFresh() {
    if (!$('[data-fresh]')) return;
    const list = DD.deals.filter(d => d.isNew).sort((a, b) => (b.added || '').localeCompare(a.added || '') || (b.hot - a.hot)).slice(0, 6);
    $('[data-fresh]').innerHTML = list.map((d, i) => `
      <li style="${vars(d)}"><button type="button" data-action="open" data-id="${d.id}">
        <span class="fresh-n"><small>N°</small>${pad2(i + 1)}</span>
        <span class="mini-ico">${DD.iconSVG(d, 20)}</span>
        <span class="row-name"><b>${esc(d.name)}</b><small>${esc(d.brand)} · ${esc(DD.fmtDate(d.added))}</small></span>
        <span class="row-val">${esc(d.value)}</span>
      </button></li>`).join('');
  }
  function renderEnding() {
    const list = DD.deals.filter(d => { const n = DD.daysLeft(d); return n != null && n >= 0; })
      .sort((a, b) => DD.daysLeft(a) - DD.daysLeft(b)).slice(0, 5);
    const el = $('[data-ending]');
    if (!el) return;
    if (!list.length) { el.innerHTML = '<li class="ending-note">Nothing is about to expire. Nice.</li>'; return; }
    el.innerHTML = list.map(d => {
      const n = DD.daysLeft(d);
      const p = Math.max(6, Math.min(100, 100 - (n / 120) * 100));
      return `<li style="${vars(d)}"><button type="button" data-action="open" data-id="${d.id}">
        <span class="mini-ico">${DD.iconSVG(d, 20)}</span>
        <span class="row-name"><b>${esc(d.name)}</b><small>${esc(d.brand)} · ends ${esc(DD.fmtDate(d.expires, true))}</small></span>
        <span class="end-days"><b>${n}</b><small>day${n === 1 ? '' : 's'}</small></span>
        <span class="bar" aria-hidden="true"><i style="width:${p.toFixed(0)}%"></i></span>
      </button></li>`;
    }).join('');
  }

  /* ---------- radar ---------- */
  async function renderRadar() {
    const list = $('[data-radar]'), st = $('[data-radar-status]');
    if (!list) return;
    const r = await DD.radar();
    st.classList.toggle('snapshot', !r.live);
    st.innerHTML = `<i class="pulse" aria-hidden="true"></i>${r.live ? 'Live' : 'Snapshot'}${r.updated ? ' · ' + esc(DD.timeAgo(r.updated)) : ''}`;
    const items = (r.items || []).slice(0, 10);
    list.innerHTML = items.length ? items.map(it => `
      <li>
        <span class="rd-pts">${Number(it.points) || 0}<small>points</small></span>
        <div>
          <a class="rd-title" href="${esc(safeUrl(it.url || it.hn))}" target="_blank" rel="noopener noreferrer">${esc(it.title)}</a>
          <p class="rd-meta"><span>${esc(it.host || 'news.ycombinator.com')}</span><a href="${esc(safeUrl(it.hn))}" target="_blank" rel="noopener noreferrer">${Number(it.comments) || 0} comments</a><span>${esc(DD.timeAgo(it.at))}</span></p>
        </div>
      </li>`).join('') : '<li class="rd-empty">No deal chatter right now. Check back soon.</li>';
  }

  /* ---------- detail sheet ---------- */
  let sheetFocus = null;
  function openSheet(d) {
    if (!d) return;
    const sheet = $('[data-sheet]'), panel = $('[data-sheet-panel]');
    if (sheet.hidden) sheetFocus = document.activeElement;
    const n = DD.daysLeft(d);
    const tags = [`<span class="tag">${esc(DD.kinds[d.kind])}</span>`];
    tags.push(d.card === false ? '<span class="tag ok">No card needed</span>' : d.card === true ? '<span class="tag">Card required</span>' : '<span class="tag">Card: check the provider</span>');
    if (n != null) tags.push(`<span class="tag${n <= 14 ? ' warn' : ''}">${esc(DD.expiryLabel(d))}</span>`);
    if (d.isNew) tags.push('<span class="tag new">New this week</span>');
    panel.setAttribute('style', vars(d));
    panel.innerHTML = `
      <button type="button" class="sh-x" data-action="close-sheet" aria-label="Close">${ICON.x}</button>
      <div class="sh-hero">
        <span class="sh-icon">${DD.iconSVG(d, 74)}</span>
        ${(d.perks || []).slice(0, 3).map((p, i) => `<span class="sh-pill p${i + 1}">${esc(p)}</span>`).join('')}
      </div>
      <div class="sh-body">
        <p class="sh-meta">${esc(d.brand)} · ${esc(catLabel(d.cat))}</p>
        <h2 id="sheet-title">${esc(d.name)}</h2>
        <div class="sh-price"><b>${esc(d.value)}</b><span>${esc(d.valueNote || '')}</span></div>
        <p class="sh-pitch">${esc(d.pitch)}</p>
        <div class="sh-tags">${tags.join('')}</div>
        <p class="sh-details">${esc(d.details)}</p>
        <h3>How to claim</h3>
        <ol class="sh-steps">${d.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        ${d.code ? `<div class="sh-code"><span>Code</span><code>${esc(d.code)}</code><button type="button" class="btn btn-glass btn-sm" data-action="copy-code" data-code="${esc(d.code)}">${ICON.copy}Copy</button></div>` : ''}
        <p class="sh-src">${(d.src || d.url) ? `Source: <a href="${esc(safeUrl(d.srcUrl || d.url))}" target="_blank" rel="noopener">${esc(d.src || DD.hostOf(d.url))}</a> · ` : ""}checked ${esc(DD.fmtDate(DD.updated, true))}${d.slug ? ` · <a class="sh-page" href="/${esc(d.slug)}">Open full page</a>` : ''}</p>
        <div class="sh-actions">
          ${grabBtn(d, 'btn btn-dark', ['In your bag', 'Add to bag'])}
          <a class="btn btn-glass" href="${esc(safeUrl(d.url))}" target="_blank" rel="noopener" data-action="claim-link" data-id="${d.id}">Claim on ${esc(DD.hostOf(d.url))}${ICON.out}</a>
        </div>
      </div>`;
    sheet.hidden = false;
    document.documentElement.classList.add('lock');
    panel.scrollTop = 0;
    const body = $('.sh-body', panel); if (body) body.scrollTop = 0;
    requestAnimationFrame(() => { const x = $('.sh-x', panel); if (x) x.focus(); });
    try { const u = new URL(location.href); u.searchParams.set('deal', d.id); history.replaceState(null, '', u); } catch { /* ignore */ }
  }
  function closeSheet() {
    const sheet = $('[data-sheet]');
    if (sheet.hidden) return;
    sheet.hidden = true;
    if ($('[data-drawer]').hidden) document.documentElement.classList.remove('lock');
    try { const u = new URL(location.href); u.searchParams.delete('deal'); history.replaceState(null, '', u); } catch { /* ignore */ }
    if (sheetFocus && sheetFocus.focus && document.contains(sheetFocus)) sheetFocus.focus();
  }

  /* ---------- bag drawer ---------- */
  let bagFocus = null;
  function renderBag() {
    const items = DD.bag.items();
    const claimedN = items.filter(d => DD.claimed.has(d.id)).length;
    const total = DD.bag.total();
    const freebies = items.filter(d => !d.usd).length;
    $('[data-bag-empty]').hidden = items.length > 0;
    $('[data-bag-foot]').hidden = items.length === 0;
    const sum = $('[data-bag-sum]');
    sum.hidden = items.length === 0;
    sum.innerHTML = items.length ? `
      <small>${total ? 'Est. value in your bag' : 'In your bag'}</small>
      <b>${total ? esc(DD.money(total, false)) : `${items.length} free`}</b>
      <p>${items.length} deal${items.length === 1 ? '' : 's'}${total && freebies ? ` · plus ${freebies} free tier${freebies === 1 ? '' : 's'} & models` : ''} · ${claimedN} claimed</p>
      <div class="bag-prog" aria-hidden="true"><i style="--p:${items.length ? (claimedN / items.length) * 100 : 0}%"></i></div>` : '';
    $('[data-bag-list]').innerHTML = items.map(d => {
      const c = DD.claimed.has(d.id);
      return `<li class="bag-item${c ? ' is-claimed' : ''}" style="${vars(d)}">
        <span class="bag-ico">${DD.iconSVG(d, 22)}</span>
        <button type="button" class="bag-name" data-action="open" data-id="${d.id}"><b>${esc(d.name)}</b><small>${esc(d.value)}${d.valueNote ? ' · ' + esc(d.valueNote) : ''}</small></button>
        <span class="bag-acts">
          <a class="bag-claim" href="${esc(safeUrl(d.url))}" target="_blank" rel="noopener" data-action="claim-link" data-id="${d.id}">${c ? ICON.check + 'Claimed' : 'Claim' + ICON.out}</a>
          <button type="button" class="bag-x" data-action="remove" data-id="${d.id}" aria-label="Remove ${esc(d.name)}">${ICON.x}</button>
        </span>
      </li>`;
    }).join('');
    const next = items.find(d => !DD.claimed.has(d.id));
    const nb = $('[data-action="claim-next"]');
    nb.disabled = !next;
    nb.innerHTML = next ? `Claim ${esc(next.brand)} next <span aria-hidden="true">↗</span>` : 'All claimed. Nice haul.';
  }
  function openBag() {
    const dr = $('[data-drawer]');
    if (dr.hidden) bagFocus = document.activeElement;
    renderBag();
    dr.hidden = false;
    document.documentElement.classList.add('lock');
    requestAnimationFrame(() => { const b = $('[data-drawer-panel] .icon-btn'); if (b) b.focus(); });
  }
  function closeBag() {
    const dr = $('[data-drawer]');
    if (dr.hidden) return;
    dr.hidden = true;
    if ($('[data-sheet]').hidden) document.documentElement.classList.remove('lock');
    if (bagFocus && bagFocus.focus && document.contains(bagFocus)) bagFocus.focus();
  }

  /* ---------- grab + fly ---------- */
  function bumpBag() {
    $$('.bag-btn, .dock-bag').forEach(b => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); });
  }
  function fly(fromEl, d) {
    const target = $$('.bag-btn, .dock-bag').find(el => el.offsetParent !== null && el.getBoundingClientRect().width > 0);
    if (!fromEl || !target || DD.reducedMotion() || !Element.prototype.animate) { bumpBag(); return; }
    const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
    const dot = document.createElement('div');
    dot.className = 'fly';
    dot.setAttribute('style', vars(d));
    dot.innerHTML = DD.iconSVG(d, 22);
    dot.style.left = (a.left + a.width / 2 - 23) + 'px';
    dot.style.top = (a.top + a.height / 2 - 23) + 'px';
    document.body.appendChild(dot);
    const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    const lift = Math.min(160, Math.abs(dy) * 0.35 + 60);
    const anim = dot.animate([
      { transform: 'translate(0,0) scale(.5)', opacity: 0 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - lift}px) scale(1.12)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(.35)`, opacity: 0.7 }
    ], { duration: 780, easing: 'cubic-bezier(.5,0,.3,1)' });
    anim.onfinish = () => { dot.remove(); bumpBag(); };
  }
  function grab(id, fromEl) {
    const d = DD.get(id);
    if (!d) return;
    if (DD.bag.has(id)) {
      DD.bag.remove(id);
      toast(`Removed ${d.name}`, { label: 'Undo', fn: () => DD.bag.add(id) });
      return;
    }
    DD.bag.add(id);
    fly(fromEl, d);
    window.dispatchEvent(new CustomEvent('dd:grab', { detail: { id } }));
    toast(`${d.name} is in your bag`, { label: 'View bag', fn: openBag });
  }

  /* ---------- events ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-action],[data-cat],[data-quick]');
    if (!t) return;
    if (t.dataset.cat) { setCat(t.dataset.cat); return; }
    if (t.dataset.quick) { quick(t.dataset.quick); return; }
    const id = t.dataset.id;
    switch (t.dataset.action) {
      case 'grab': e.preventDefault(); grab(id, t); break;
      case 'open': e.preventDefault(); openSheet(DD.get(id)); break;
      case 'save': {
        e.preventDefault();
        const on = DD.saved.toggle(id);
        t.setAttribute('aria-pressed', String(on));
        toast(on ? 'Saved to your hearts' : 'Removed from saved');
        renderCats();
        if (state.cat === 'saved') renderGrid(true);
        break;
      }
      case 'palette': pal.open(); break;
      case 'kind': state.kind = t.dataset.kind; renderGrid(); break;
      case 'xph-cat': xphCat = t.dataset.xcat; renderXpHome(); break;
      case 'xp-menu': document.documentElement.classList.toggle('xp-menu'); break;
      case 'bag': openBag(); break;
      case 'close-sheet': closeSheet(); break;
      case 'close-bag': closeBag(); break;
      case 'go-store': closeBag(); goStore(); break;
      case 'remove': { const d = DD.get(id); DD.bag.remove(id); if (d) toast(`Removed ${d.name}`, { label: 'Undo', fn: () => DD.bag.add(id) }); break; }
      case 'claim-link': DD.claimed.add(id); break;
      case 'claim-next': {
        const next = DD.bag.items().find(d => !DD.claimed.has(d.id));
        if (next) DD.claim(next);
        break;
      }
      case 'copy-list':
        DD.copy(DD.markdown(DD.bag.items())).then(ok => toast(ok ? 'Checklist copied as Markdown' : 'Could not copy, try again'));
        break;
      case 'clear-bag': {
        const prev = DD.bag.ids();
        DD.bag.clear();
        toast('Bag cleared', { label: 'Undo', fn: () => prev.forEach(x => DD.bag.add(x)) });
        break;
      }
      case 'copy-code':
        DD.copy(t.dataset.code).then(ok => toast(ok ? `Code ${t.dataset.code} copied` : 'Could not copy'));
        break;
      case 'reset':
        Object.assign(state, { cat: PAGE_CAT || 'all', kind: 'all', q: '', sort: 'hot', noCard: false });
        syncControls(); renderGrid();
        break;
    }
  });

  function quick(k) {
    const to = { nocard: '/store/?nocard=1', open: pageHref('open'), student: pageHref('student'), startup: pageHref('startup') + '?sort=value' };
    location.href = to[k] || '/store/';
  }

  const heroSearch = $('[data-hero-search]');
  if (heroSearch) heroSearch.addEventListener('submit', e => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get('q') || '').trim();
    location.href = '/store/' + (q ? '?q=' + encodeURIComponent(q) : '');
  });
  let qTimer = 0;
  $('[data-store-q]')?.addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = e.target.value.trim(); renderGrid(); }, 120); });
  $('[data-store-sort]')?.addEventListener('change', e => { state.sort = e.target.value; renderGrid(); });
  const kindSel = $('[data-store-kind]');
  if (kindSel) kindSel.addEventListener('change', e => { state.kind = e.target.value; renderGrid(); });
  $('[data-store-nocard]')?.addEventListener('change', e => { state.noCard = e.target.checked; renderGrid(); });
  $('[data-more]')?.addEventListener('click', () => { state.limit += PAGE; renderGrid(true); });

  document.addEventListener('keydown', e => {
    const sheetOpen = !$('[data-sheet]').hidden, bagOpen = !$('[data-drawer]').hidden;
    if (e.key === 'Escape' && !e.defaultPrevented) {
      if (sheetOpen) closeSheet(); else if (bagOpen) closeBag();
    }
    if (e.key === 'Tab') {
      if (sheetOpen) DD.trapFocus($('[data-sheet-panel]'), e);
      else if (bagOpen) DD.trapFocus($('[data-drawer-panel]'), e);
    }
  });

  DD.on(type => {
    if (type === 'bag' || type === 'claimed') {
      syncGrab();
      if (!$('[data-drawer]').hidden) renderBag();
    }
  });

  const pal = DD.palette({
    onOpen: d => openSheet(d),
    onGrab: d => grab(d.id),
    placeholder: `Search ${DD.deals.length} deals: “gpu”, “students”, “open weights”…`
  });

  /* ---------- reveal ---------- */
  function reveal() {
    const els = $$('.section .sec-head, .rail, .cats, .toolbar, .panel, .radar-list, .how-card, .faq-list, .brands');
    if (!('IntersectionObserver' in window) || DD.reducedMotion()) return;
    els.forEach(el => el.setAttribute('data-reveal', ''));
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(el => io.observe(el));
  }

  function renderFootCats() {
    if (!$('[data-foot-cats]')) return;
    $('[data-foot-cats]').innerHTML = [{ id: 'all', label: 'All deals' }, ...DD.cats].map(c => `<li><a href="${pageHref(c.id)}">${esc(c.label)}</a></li>`).join('');
  }

  /* ---------- URL filters (/store/?q=gpu&nocard=1&sort=value) ---------- */
  function readParams() {
    const p = new URLSearchParams(location.search);
    if (p.get('q')) state.q = p.get('q').slice(0, 80);
    if (['hot', 'value', 'new', 'ending', 'az'].includes(p.get('sort'))) state.sort = p.get('sort');
    if (p.get('kind') && DD.kinds[p.get('kind')]) state.kind = p.get('kind');
    if (p.get('nocard') === '1') state.noCard = true;
    if (p.get('saved') === '1') state.cat = 'saved';
    if (IS_EXPLORE && p.get('cat')) {
      const c = DD.cats.find(x => x.slug === p.get('cat') || x.id === p.get('cat'));
      if (c) state.cat = c.id; else if (p.get('cat') === 'saved') state.cat = 'saved';
    }
  }

  /* ---------- boot ---------- */
  $$('[data-kbd]').forEach(k => { k.textContent = isMac ? '⌘K' : 'Ctrl K'; });
  renderStats();
  renderTiles();
  renderBrands();
  renderPicks();
  renderKinds();
  if (IS_EXPLORE && document.body.dataset.xpCat && document.body.dataset.xpCat !== 'all') state.cat = document.body.dataset.xpCat;
  if (IS_PAGE) { readParams(); syncControls(); }
  renderCats();
  renderGrid();
  renderFresh();
  renderEnding();
  renderFootCats();
  renderXpHome();
  renderPremium();
  syncGrab();
  renderRadar();
  reveal();

  const deep = new URLSearchParams(location.search).get('deal');
  if (deep && DD.get(deep)) openSheet(DD.get(deep));
})();
