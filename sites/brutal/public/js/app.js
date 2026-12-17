/* DevDeals · Brutal edition UI */
(function () {
  'use strict';
  const DD = window.DD;
  if (!DD) return;
  document.documentElement.classList.add('js');

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = DD.esc;
  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
  const PAGE = 12;
  const VIEW_KEY = 'brutal:view';

  /* Category colours and glyphs: one loud colour per shelf. */
  const CAT = {
    'ai-api': { c: '#FFE14D', g: 'API' },
    open: { c: '#3DDC97', g: 'OSS' },
    coding: { c: '#FF8FD8', g: '</>' },
    cloud: { c: '#2B59FF', g: 'GPU', dark: true },
    stack: { c: '#B9A6FF', g: 'DB' },
    student: { c: '#FF5A1F', g: 'EDU' },
    startup: { c: '#5CE1E6', g: '$$$' },
    perk: { c: '#C6F432', g: '%' }
  };
  const tone = id => CAT[id] || { c: '#FFE14D', g: '★' };
  const catLabel = id => (DD.cat(id) || {}).label || '';
  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : '#');
  const pad2 = n => String(n).padStart(2, '0');
  const HEART = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20.5s-8-4.9-8-10.9A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8 2.8c0 6-8 10.9-8 10.9z"/></svg>';

  let view = 'grid';
  try { view = localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'; } catch { /* private mode */ }
  const state = { cat: 'all', kind: 'all', q: '', sort: 'hot', noCard: false, limit: PAGE };

  /* Deterministic fake barcode, seeded by a string. */
  function barcode(seed, bars = 44) {
    let h = 2166136261;
    const s = String(seed);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    if (!h) h = 0x9e3779b9;
    const rnd = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
    let x = 0, r = '';
    for (let i = 0; i < bars; i++) {
      const w = 1 + Math.floor(rnd() * 3);
      r += `<rect x="${x}" width="${w}" height="40"/>`;
      x += w + 1 + Math.floor(rnd() * 2);
    }
    return `<svg class="barcode" viewBox="0 0 ${x} 40" preserveAspectRatio="none" aria-hidden="true" focusable="false"><g fill="currentColor">${r}</g></svg>`;
  }

  function isoWeek(s) {
    const [y, m, d] = String(s).split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 86400000 + 1) / 7);
  }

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

  /* ---------- grab buttons ---------- */
  const grabLabel = on => (on ? 'In cart ✓' : 'Grab it +');
  const grabBtn = (d, cls) => {
    const on = DD.bag.has(d.id);
    return `<button type="button" class="${cls}" data-action="grab" data-id="${d.id}" aria-pressed="${on}"><span data-gl>${grabLabel(on)}</span><span class="sr"> ${esc(d.name)}</span></button>`;
  };
  function syncGrab() {
    $$('[data-action="grab"]').forEach(el => {
      const on = DD.bag.has(el.dataset.id);
      if (el.getAttribute('aria-pressed') !== String(on)) {
        el.setAttribute('aria-pressed', String(on));
        const l = el.querySelector('[data-gl]');
        if (l) l.textContent = grabLabel(on);
      }
    });
    $$('.card[data-id], .poster[data-id]').forEach(c => c.classList.toggle('is-in', DD.bag.has(c.dataset.id)));
    $$('[data-bag-count]').forEach(el => { el.textContent = DD.bag.count(); });
  }

  /* ---------- ticker ---------- */
  function renderTicker() {
    const list = DD.filter({ sort: 'hot' }).slice(0, 16);
    const item = d => `<button type="button" class="tk-item" tabindex="-1" data-action="open" data-id="${d.id}"><i>★</i><b>${esc(d.brand)}</b>${esc(d.value)}<small>${esc(d.valueNote || DD.kinds[d.kind])}</small></button>`;
    const html = list.map(item).join('');
    $('[data-ticker]').innerHTML = `<div class="tk">${html}</div><div class="tk" aria-hidden="true">${html}</div>`;
  }

  /* ---------- stats ---------- */
  function renderStats() {
    const s = DD.stats();
    const [y, m, d] = String(DD.updated).split('-');
    $$('[data-stat="deals"]').forEach(el => { el.textContent = s.deals; });
    $$('[data-stat="updated"]').forEach(el => { el.textContent = s.updatedLabel; });
    $$('[data-stat="stamp"]').forEach(el => { el.textContent = `${d}.${m}.${String(y).slice(2)}`; });
    $$('[data-stat="issue"]').forEach(el => { el.textContent = '#' + String(isoWeek(DD.updated)).padStart(3, '0'); });
    const map = {
      usd: [s.totalUsd, n => DD.money(Math.round(n))],
      nocard: [s.noCard],
      open: [s.open],
      fresh: [s.fresh]
    };
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        const [to, fmt] = map[en.target.dataset.count];
        DD.countUp(en.target, to, fmt ? { fmt, dur: 1100 } : { dur: 1100 });
      });
    }, { threshold: 0.4 });
    $$('[data-count]').forEach(el => {
      const mm = map[el.dataset.count];
      if (!mm) return;
      el.textContent = mm[1] ? mm[1](0) : '0';
      io.observe(el);
    });
  }

  /* ---------- category cube ---------- */
  function renderCube() {
    const counts = DD.counts();
    const ids = ['ai-api', 'open', 'coding', 'cloud', 'student', 'startup'].filter(id => DD.cat(id));
    const faces = ['front', 'right', 'back', 'left', 'top', 'bottom'];
    $('[data-cube]').innerHTML = `<div class="cube-spin">${ids.map((id, i) => {
      const t = tone(id);
      return `<button type="button" class="face f-${faces[i]}${t.dark ? ' dark' : ''}" style="--fc:${t.c}" data-cat="${id}" data-jump>
        <span class="face-g" aria-hidden="true">${esc(t.g)}</span>
        <span class="face-l">${esc(catLabel(id))}</span>
        <span class="face-n">${counts[id] || 0} deals →</span>
      </button>`;
    }).join('')}</div>`;
  }

  /* ---------- hot posters ---------- */
  function posterList() {
    const order = ['startup', 'ai-api', 'open', 'cloud', 'coding', 'student', 'stack', 'perk'];
    const out = [];
    for (const id of order) {
      const best = DD.deals.filter(d => d.cat === id)
        .sort((a, b) => (b.hot - a.hot) || (b.isNew - a.isNew) || (b.usd - a.usd))[0];
      if (best) out.push(best);
      if (out.length === 6) break;
    }
    return out;
  }
  function posterHTML(d, i) {
    const t = tone(d.cat);
    return `<article class="poster${t.dark ? ' dark' : ''}${i === 0 ? ' is-lead' : ''}" style="--pc:${t.c}" data-id="${d.id}">
      <button type="button" class="poster-open" data-action="open" data-id="${d.id}" aria-label="View ${esc(d.name)}"></button>
      <span class="p-bg" aria-hidden="true">${esc(t.g)}</span>
      <div class="p-top">
        <span class="p-ico">${DD.iconSVG(d, 26)}</span>
        <span class="p-brand">${esc(d.brand)}<small>${esc(catLabel(d.cat))} · ${esc(DD.kinds[d.kind])}</small></span>
        <span class="p-no">N°${pad2(i + 1)}</span>
      </div>
      ${d.isNew ? '<span class="p-stamp new">New!</span>' : d.hot ? '<span class="p-stamp">Hot</span>' : ''}
      <p class="p-value${d.value.length > 5 ? ' is-long' : ''}">${esc(d.value)}</p>
      <p class="p-note">${esc(d.valueNote || DD.kinds[d.kind])}</p>
      <h3 class="p-name">${esc(d.name)}</h3>
      <p class="p-pitch">${esc(d.pitch)}</p>
      <div class="p-foot">
        ${barcode(d.id)}
        <div class="p-acts">
          ${grabBtn(d, 'bbtn bbtn-black')}
          <button type="button" class="bbtn bbtn-white" data-action="open" data-id="${d.id}">Details</button>
        </div>
      </div>
    </article>`;
  }
  function renderPosters() { $('[data-posters]').innerHTML = posterList().map(posterHTML).join(''); }

  /* ---------- store ---------- */
  function renderCats() {
    const counts = DD.counts();
    const all = [{ id: 'all', label: 'All' }, ...DD.cats];
    let html = all.map(c => {
      const t = c.id === 'all' ? { c: '#0A0A0A' } : tone(c.id);
      return `<button type="button" class="chip${t.dark ? ' dark' : ''}" style="--cc:${t.c}" data-cat="${c.id}" aria-pressed="${state.cat === c.id}">${esc(c.label)}<b>${counts[c.id] || 0}</b></button>`;
    }).join('');
    const nSaved = DD.saved.count();
    if (nSaved) html += `<button type="button" class="chip" style="--cc:#FF8FD8" data-cat="saved" aria-pressed="${state.cat === 'saved'}">♥ Saved<b>${nSaved}</b></button>`;
    $('[data-cats]').innerHTML = html;
  }
  function renderKinds() {
    $('[data-store-kind]').innerHTML = '<option value="all">All</option>' + Object.entries(DD.kinds).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
  }
  function currentList() {
    if (state.cat === 'saved') return DD.filter({ ...state, cat: 'all' }).filter(d => DD.saved.has(d.id));
    return DD.filter(state);
  }
  function cardHTML(d, i) {
    const t = tone(d.cat), c = DD.cat(d.cat) || {};
    const n = DD.daysLeft(d);
    const ending = n != null && n >= 0 && n <= 30;
    const inBag = DD.bag.has(d.id);
    return `<article class="card${inBag ? ' is-in' : ''}${t.dark ? ' dark' : ''}" style="--cc:${t.c};animation-delay:${Math.min(i % PAGE, 11) * 30}ms" data-id="${d.id}">
      <button type="button" class="card-open" data-action="open" data-id="${d.id}" aria-label="View ${esc(d.name)}"></button>
      <header class="card-head">
        <span class="card-ico">${DD.iconSVG(d, 26)}</span>
        <span class="card-cat">${esc(c.short || c.label || '')}<small>${esc(DD.kinds[d.kind])}</small></span>
        <button type="button" class="card-save" data-action="save" data-id="${d.id}" aria-pressed="${DD.saved.has(d.id)}" aria-label="Save ${esc(d.name)}">${HEART}</button>
      </header>
      <div class="card-price"><b>${esc(d.value)}</b><small>${esc(d.valueNote || DD.kinds[d.kind])}</small></div>
      <div class="card-main">
        <h3>${esc(d.name)}</h3>
        <p class="card-brand">${esc(d.brand)}${d.card === false ? ' · <span class="nc">No card</span>' : ''}</p>
        <p class="card-pitch">${esc(d.pitch)}</p>
        ${ending ? `<p class="card-end">⏱ ${esc(DD.expiryLabel(d))}</p>` : ''}
      </div>
      ${d.isNew ? '<span class="card-stamp new">New!</span>' : d.hot ? '<span class="card-stamp">Hot</span>' : ''}
      <footer class="card-foot">${barcode(d.id, 30)}${grabBtn(d, 'grab')}</footer>
    </article>`;
  }
  function renderGrid(keepLimit) {
    if (!keepLimit) state.limit = PAGE;
    const list = currentList();
    const shown = list.slice(0, state.limit);
    const grid = $('[data-grid]');
    grid.innerHTML = shown.length ? shown.map(cardHTML).join('') : `
      <div class="empty">
        <h3>Nothing here.</h3>
        <p>No deal matches that. Try another shelf, clear the search, or untick “No card”.</p>
        <button type="button" class="bbtn bbtn-black" data-action="reset">Reset filters</button>
      </div>`;
    grid.classList.toggle('is-list', view === 'list');
    const more = $('[data-more]');
    const left = list.length - state.limit;
    more.hidden = left <= 0;
    more.textContent = `Load ${Math.min(PAGE, Math.max(left, 0))} more ↓`;
    $('[data-store-count]').textContent = list.length ? `Showing ${shown.length} / ${list.length} deal${list.length === 1 ? '' : 's'}` : '0 deals';
    const c = DD.cat(state.cat);
    $('[data-cat-blurb]').textContent = c ? c.blurb : state.cat === 'saved' ? 'Deals you hearted. Saved in this browser.' : 'Everything we track. Filter it, sort it, grab it.';
    $$('[data-cat]').forEach(b => { if (b.classList.contains('chip')) b.setAttribute('aria-pressed', String(b.dataset.cat === state.cat)); });
  }
  function goStore() {
    const el = $('#store');
    if (el) el.scrollIntoView({ behavior: DD.reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }
  function setCat(cat, jump) {
    state.cat = cat;
    renderGrid();
    if (jump) goStore();
  }
  function syncSort() { $$('[data-sort]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === state.sort))); }
  function applyView() {
    $('[data-grid]').classList.toggle('is-list', view === 'list');
    $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
  }
  function syncControls() {
    $('[data-store-q]').value = state.q;
    $('[data-store-kind]').value = state.kind;
    $('[data-store-nocard]').checked = state.noCard;
    syncSort();
  }

  /* ---------- drops ---------- */
  function renderFresh() {
    const list = DD.deals.filter(d => d.isNew).sort((a, b) => (b.added || '').localeCompare(a.added || '') || (b.hot - a.hot)).slice(0, 6);
    $('[data-fresh]').innerHTML = list.map((d, i) => `
      <li><button type="button" data-action="open" data-id="${d.id}">
        <span class="f-n">${pad2(i + 1)}</span>
        <span class="mini-ico">${DD.iconSVG(d, 20)}</span>
        <span class="row-name"><b>${esc(d.name)}</b><small>${esc(d.brand)} · ${esc(DD.fmtDate(d.added))}</small></span>
        <span class="row-val">${esc(d.value)}</span>
      </button></li>`).join('');
  }
  function renderEnding() {
    const list = DD.deals.filter(d => { const n = DD.daysLeft(d); return n != null && n >= 0; })
      .sort((a, b) => DD.daysLeft(a) - DD.daysLeft(b)).slice(0, 5);
    const el = $('[data-ending]');
    if (!list.length) { el.innerHTML = '<li class="ending-note">Nothing is about to expire. Nice.</li>'; return; }
    el.innerHTML = list.map(d => {
      const n = DD.daysLeft(d);
      const p = Math.max(6, Math.min(100, 100 - (n / 120) * 100));
      return `<li><button type="button" data-action="open" data-id="${d.id}">
        <span class="mini-ico">${DD.iconSVG(d, 20)}</span>
        <span class="row-name"><b>${esc(d.name)}</b><small>${esc(d.brand)} · ends ${esc(DD.fmtDate(d.expires, true))}</small></span>
        <span class="end-days"><b>${n}</b><small>day${n === 1 ? '' : 's'}</small></span>
        <span class="bar" aria-hidden="true"><i style="width:${p.toFixed(0)}%"></i></span>
      </button></li>`;
    }).join('');
  }

  /* ---------- radar terminal ---------- */
  async function renderRadar() {
    const list = $('[data-radar]'), st = $('[data-radar-status]');
    const r = await DD.radar();
    st.classList.toggle('snapshot', !r.live);
    st.textContent = `${r.live ? '● Live' : 'Snapshot'}${r.updated ? ' · ' + DD.timeAgo(r.updated) : ''}`;
    const items = (r.items || []).slice(0, 12);
    const rows = items.length ? items.map((it, i) => `
      <li>
        <span class="t-ln">${pad2(i + 1)}</span>
        <span class="t-pts">▲ ${Number(it.points) || 0}</span>
        <div class="t-body">
          <a class="t-title" href="${esc(safeUrl(it.url || it.hn))}" target="_blank" rel="noopener noreferrer">${esc(it.title)}</a>
          <p class="t-meta"><span>${esc(it.host || 'news.ycombinator.com')}</span><a href="${esc(safeUrl(it.hn))}" target="_blank" rel="noopener noreferrer">${Number(it.comments) || 0} comments</a><span>${esc(DD.timeAgo(it.at))}</span></p>
        </div>
      </li>`).join('') : '<li class="t-empty"><span class="t-ln">--</span><span>$</span><span>No deal chatter right now. Check back soon.</span></li>';
    list.innerHTML = rows + '<li class="t-cursor" aria-hidden="true"><span class="t-ln"></span><span>$</span><span><i class="caret"></i></span></li>';
  }

  /* ---------- detail modal ---------- */
  let sheetFocus = null;
  function openSheet(d) {
    if (!d) return;
    const sheet = $('[data-sheet]'), panel = $('[data-sheet-panel]');
    if (sheet.hidden) sheetFocus = document.activeElement;
    const t = tone(d.cat);
    const n = DD.daysLeft(d);
    const host = DD.hostOf(d.url);
    const tags = [`<span class="tag">${esc(DD.kinds[d.kind])}</span>`];
    tags.push(d.card === false ? '<span class="tag ok">No card needed</span>' : '<span class="tag">Card required</span>');
    if (n != null) tags.push(`<span class="tag${n <= 14 ? ' warn' : ''}">${esc(DD.expiryLabel(d))}</span>`);
    if (d.isNew) tags.push('<span class="tag new">New this week</span>');
    panel.className = 'modal-box' + (t.dark ? ' dark' : '');
    panel.setAttribute('style', `--cc:${t.c}`);
    panel.innerHTML = `
      <button type="button" class="m-x" data-action="close-sheet" aria-label="Close">✕</button>
      <aside class="m-side">
        <span class="m-ico">${DD.iconSVG(d, 50)}</span>
        <p class="m-kind">${esc(catLabel(d.cat))} / ${esc(DD.kinds[d.kind])}</p>
        <p class="m-value${d.value.length > 5 ? ' is-long' : ''}">${esc(d.value)}</p>
        <p class="m-note">${esc(d.valueNote || '')}</p>
        <ul class="m-perks">${(d.perks || []).slice(0, 4).map(p => `<li>${esc(p)}</li>`).join('')}</ul>
        ${barcode(d.id, 60)}
        <p class="m-sku">SKU ${esc(d.id.toUpperCase())}</p>
      </aside>
      <div class="m-main">
        <p class="m-meta">${esc(d.brand)} · checked ${esc(DD.fmtDate(DD.updated, true))}</p>
        <h2 id="sheet-title">${esc(d.name)}</h2>
        <p class="m-pitch">${esc(d.pitch)}</p>
        <div class="m-tags">${tags.join('')}</div>
        <p class="m-details">${esc(d.details)}</p>
        <h3>How to claim</h3>
        <ol class="m-steps">${(d.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        ${d.code ? `<div class="m-code"><span>Code</span><code>${esc(d.code)}</code><button type="button" class="bbtn bbtn-yellow" data-action="copy-code" data-code="${esc(d.code)}">Copy</button></div>` : ''}
        <p class="m-src">Source: <a href="${esc(safeUrl(d.srcUrl || d.url))}" target="_blank" rel="noopener">${esc(d.src || host)}</a></p>
        <div class="m-actions">
          ${grabBtn(d, 'bbtn bbtn-yellow bbtn-xl')}
          <a class="bbtn bbtn-black bbtn-xl" href="${esc(safeUrl(d.url))}" target="_blank" rel="noopener" data-action="claim-link" data-id="${d.id}">Claim on ${esc(host)} ↗</a>
        </div>
      </div>`;
    sheet.hidden = false;
    document.documentElement.classList.add('lock');
    panel.scrollTop = 0;
    const main = $('.m-main', panel); if (main) main.scrollTop = 0;
    requestAnimationFrame(() => { const x = $('.m-x', panel); if (x) x.focus(); });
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

  /* ---------- receipt cart ---------- */
  let bagFocus = null;
  function renderBag() {
    const items = DD.bag.items();
    const claimedN = items.filter(d => DD.claimed.has(d.id)).length;
    const total = DD.bag.total();
    const freebies = items.filter(d => !d.usd).length;
    const now = new Date();
    $('[data-receipt-date]').textContent = `${pad2(now.getMonth() + 1)}/${pad2(now.getDate())}/${now.getFullYear()} ${pad2(now.getHours())}:${pad2(now.getMinutes())} · Reg 01`;
    $('[data-bag-empty]').hidden = items.length > 0;
    $('[data-bag-foot]').hidden = items.length === 0;
    const sum = $('[data-bag-sum]');
    sum.hidden = items.length === 0;
    $('[data-bag-list]').innerHTML = items.map(d => {
      const c = DD.claimed.has(d.id);
      return `<li class="r-item${c ? ' is-claimed' : ''}">
        <span class="r-qty">1×</span>
        <button type="button" class="r-name" data-action="open" data-id="${d.id}">${esc(d.name)}<small>${esc(d.brand)}${d.valueNote ? ' · ' + esc(d.valueNote) : ''}</small></button>
        <span class="r-val">${esc(d.usd ? DD.money(d.usd, false) : d.value)}</span>
        <span class="r-acts">
          <a class="r-claim" href="${esc(safeUrl(d.url))}" target="_blank" rel="noopener" data-action="claim-link" data-id="${d.id}">${c ? '✓ Claimed' : 'Claim ↗'}</a>
          <button type="button" class="r-x" data-action="remove" data-id="${d.id}" aria-label="Remove ${esc(d.name)}">✕</button>
        </span>
      </li>`;
    }).join('');
    sum.innerHTML = items.length ? `
      <div class="r-line"><span>Items</span><span>${items.length}</span></div>
      <div class="r-line"><span>Free tiers &amp; models</span><span>${freebies}</span></div>
      <div class="r-line"><span>Claimed</span><span>${claimedN}/${items.length}</span></div>
      <div class="r-rule"></div>
      <div class="r-total"><span>Total value<small>est. credits &amp; grants</small></span><b>${total ? esc(DD.money(total, false)) : 'FREE'}</b></div>
      <div class="r-paid"><span>You pay</span><b>$0.00</b></div>
      ${barcode('cart:' + DD.bag.ids().join(','), 64)}
      <p class="r-thanks">Thank you. Now go build something.</p>` : '';
    const next = items.find(d => !DD.claimed.has(d.id));
    const nb = $('[data-action="claim-next"]');
    nb.disabled = !next;
    nb.textContent = next ? `Claim ${next.brand} next ↗` : 'All claimed. Nice haul.';
  }
  function openBag() {
    const dr = $('[data-drawer]');
    if (dr.hidden) bagFocus = document.activeElement;
    renderBag();
    dr.hidden = false;
    document.documentElement.classList.add('lock');
    requestAnimationFrame(() => { const b = $('.r-close'); if (b) b.focus(); });
  }
  function closeBag() {
    const dr = $('[data-drawer]');
    if (dr.hidden) return;
    dr.hidden = true;
    if ($('[data-sheet]').hidden) document.documentElement.classList.remove('lock');
    if (bagFocus && bagFocus.focus && document.contains(bagFocus)) bagFocus.focus();
  }

  /* ---------- grab: fly + stamp ---------- */
  function bumpCart() {
    $$('.cell-cart').forEach(b => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); });
  }
  function fly(fromEl, d) {
    const target = $('.cell-cart');
    if (!fromEl || !target || DD.reducedMotion() || !Element.prototype.animate) { bumpCart(); return; }
    const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
    const dot = document.createElement('div');
    dot.className = 'fly';
    dot.innerHTML = DD.iconSVG(d, 22);
    dot.style.left = (a.left + a.width / 2 - 23) + 'px';
    dot.style.top = (a.top + a.height / 2 - 23) + 'px';
    document.body.appendChild(dot);
    const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    const lift = Math.min(150, Math.abs(dy) * 0.3 + 50);
    const anim = dot.animate([
      { transform: 'translate(0,0) rotate(0) scale(.6)', opacity: 0 },
      { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - lift}px) rotate(-14deg) scale(1.15)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${dx}px, ${dy}px) rotate(12deg) scale(.4)`, opacity: 0.8 }
    ], { duration: 720, easing: 'cubic-bezier(.5,0,.3,1)' });
    anim.onfinish = () => { dot.remove(); bumpCart(); };
  }
  function stampIt(el) {
    const host = el && el.closest('.card, .poster');
    if (!host || DD.reducedMotion()) return;
    const s = document.createElement('span');
    s.className = 'grabbed';
    s.textContent = 'Grabbed!';
    s.setAttribute('aria-hidden', 'true');
    host.appendChild(s);
    setTimeout(() => s.remove(), 1150);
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
    stampIt(fromEl);
    toast(`${d.name} is in your cart`, { label: 'View cart', fn: openBag });
  }

  /* ---------- events ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-action],[data-cat]');
    if (!t) return;
    if (t.dataset.cat) { setCat(t.dataset.cat, t.hasAttribute('data-jump')); return; }
    const id = t.dataset.id;
    switch (t.dataset.action) {
      case 'grab': e.preventDefault(); grab(id, t); break;
      case 'open': e.preventDefault(); openSheet(DD.get(id)); break;
      case 'save': {
        e.preventDefault();
        const on = DD.saved.toggle(id);
        t.setAttribute('aria-pressed', String(on));
        toast(on ? 'Saved to your hearts' : 'Removed from saved');
        if (state.cat === 'saved' && !DD.saved.count()) state.cat = 'all';
        renderCats();
        if (state.cat === 'saved' || state.cat === 'all') renderGrid(true);
        break;
      }
      case 'palette': pal.open(); break;
      case 'bag': openBag(); break;
      case 'close-sheet': closeSheet(); break;
      case 'close-bag': closeBag(); break;
      case 'go-store': closeBag(); goStore(); break;
      case 'remove': {
        const d = DD.get(id);
        DD.bag.remove(id);
        if (d) toast(`Removed ${d.name}`, { label: 'Undo', fn: () => DD.bag.add(id) });
        break;
      }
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
        toast('Cart cleared', { label: 'Undo', fn: () => prev.forEach(x => DD.bag.add(x)) });
        break;
      }
      case 'copy-code':
        DD.copy(t.dataset.code).then(ok => toast(ok ? `Code ${t.dataset.code} copied` : 'Could not copy'));
        break;
      case 'reset':
        Object.assign(state, { cat: 'all', kind: 'all', q: '', sort: 'hot', noCard: false });
        syncControls(); renderGrid();
        break;
    }
  });

  let qTimer = 0;
  $('[data-store-q]').addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = e.target.value.trim(); renderGrid(); }, 120); });
  $('[data-store-kind]').addEventListener('change', e => { state.kind = e.target.value; renderGrid(); });
  $('[data-store-nocard]').addEventListener('change', e => { state.noCard = e.target.checked; renderGrid(); });
  $('[data-more]').addEventListener('click', () => { state.limit += PAGE; renderGrid(true); });
  $$('[data-sort]').forEach(b => b.addEventListener('click', () => { state.sort = b.dataset.sort; syncSort(); renderGrid(); }));
  $$('[data-view]').forEach(b => b.addEventListener('click', () => {
    view = b.dataset.view === 'list' ? 'list' : 'grid';
    try { localStorage.setItem(VIEW_KEY, view); } catch { /* private mode */ }
    applyView();
  }));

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
    placeholder: `Search ${DD.deals.length} deals: gpu, students, open weights…`
  });

  /* ---------- boot ---------- */
  $$('[data-kbd]').forEach(k => { k.textContent = isMac ? '⌘K' : 'Ctrl K'; });
  renderTicker();
  renderStats();
  renderCube();
  renderPosters();
  renderKinds();
  renderCats();
  syncControls();
  renderGrid();
  applyView();
  renderFresh();
  renderEnding();
  syncGrab();
  renderRadar();

  const deep = new URLSearchParams(location.search).get('deal');
  if (deep && DD.get(deep)) openSheet(DD.get(deep));
})();
