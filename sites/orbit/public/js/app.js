/* DevDeals · Orbit edition UI */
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

  /* One neon per shelf; the 3D scene reads the same map. */
  const CAT = {
    'ai-api': '#8B6CFF',
    open: '#34E3A4',
    coding: '#FF6FB5',
    cloud: '#4DA3FF',
    stack: '#FFB547',
    student: '#FF7A45',
    startup: '#C7F75A',
    perk: '#5EE7F2'
  };
  const tone = id => CAT[id] || '#C7F75A';
  const catLabel = id => (DD.cat(id) || {}).label || '';
  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : '#');
  const pad2 = n => String(n).padStart(2, '0');
  const HEART = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 20.5s-8-4.9-8-10.9A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8 2.8c0 6-8 10.9-8 10.9z"/></svg>';
  const state = { cat: 'all', kind: 'all', q: '', sort: 'hot', noCard: false, limit: PAGE };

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
  const grabLabel = on => (on ? 'In vault ✓' : 'Add to vault');
  const grabBtn = (d, cls = 'grab') => {
    const on = DD.bag.has(d.id);
    return `<button type="button" class="${cls}" data-action="grab" data-id="${d.id}" aria-pressed="${on}"><span data-gl>${grabLabel(on)}</span><span class="sr"> ${esc(d.name)}</span></button>`;
  };
  function syncGrab() {
    $$('[data-action="grab"]').forEach(el => {
      const on = DD.bag.has(el.dataset.id);
      el.setAttribute('aria-pressed', String(on));
      const l = el.querySelector('[data-gl]');
      if (l) l.textContent = grabLabel(on);
    });
    $$('.card[data-id]').forEach(c => c.classList.toggle('is-in', DD.bag.has(c.dataset.id)));
    $$('[data-bag-count]').forEach(el => { el.textContent = DD.bag.count(); });
  }

  /* ---------- stats + index ---------- */
  function renderStats() {
    const s = DD.stats();
    $$('[data-stat="deals"]').forEach(el => { el.textContent = s.deals; });
    $$('[data-stat="updated"]').forEach(el => { el.textContent = s.updatedLabel; });
    $$('[data-stat="credit-n"]').forEach(el => { el.textContent = DD.deals.filter(d => d.usd > 0).length; });
    const map = { usd: [s.totalUsd, n => DD.money(Math.round(n))], nocard: [s.noCard], open: [s.open], fresh: [s.fresh] };
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        const [to, fmt] = map[en.target.dataset.count];
        DD.countUp(en.target, to, fmt ? { fmt, dur: 1300 } : { dur: 1300 });
      });
    }, { threshold: 0.3 });
    $$('[data-count]').forEach(el => {
      const m = map[el.dataset.count];
      if (!m) return;
      el.textContent = m[1] ? m[1](0) : '0';
      io.observe(el);
    });
  }

  function renderIndex() {
    const counts = DD.counts();
    const total = DD.deals.length;
    const top = DD.deals.filter(d => d.usd > 0).sort((a, b) => b.usd - a.usd).slice(0, 4);
    $('[data-top-credits]').innerHTML = top.map(d => `
      <li><button type="button" data-action="open" data-id="${d.id}">
        <span class="tl-ico">${DD.iconSVG(d, 16)}</span>
        <span class="tl-name">${esc(d.name)}</span>
        <span class="tl-val">${esc(DD.money(d.usd))}</span>
      </button></li>`).join('');

    /* dot matrix: one dot per deal, grouped by shelf */
    const dots = [];
    DD.cats.forEach(c => { for (let i = 0; i < (counts[c.id] || 0); i++) dots.push(c.id); });
    const matrix = $('[data-matrix]');
    matrix.innerHTML = dots.map((id, i) => `<i style="--c:${tone(id)};transition-delay:${i * 9}ms"></i>`).join('');
    new IntersectionObserver((en, o) => { if (en[0].isIntersecting) { matrix.classList.add('is-in'); o.disconnect(); } }, { threshold: 0.3 }).observe(matrix);
    $('[data-legend]').innerHTML = DD.cats.map(c => `
      <li><button type="button" data-cat="${c.id}" data-jump style="--c:${tone(c.id)}">
        <i></i><span>${esc(c.label)}</span><b>${Math.round((counts[c.id] || 0) / total * 100)}%</b>
      </button></li>`).join('');

    /* no-card ring */
    const s = DD.stats();
    const pct = s.noCard / total;
    const R = 46, C = 2 * Math.PI * R;
    $('[data-ring]').innerHTML = `
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle class="track" cx="50" cy="50" r="${R}" fill="none" stroke-width="5"/>
        <circle class="bar" cx="50" cy="50" r="${R}" fill="none" stroke-width="5" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}"/>
      </svg>
      <div class="ring-val"><b>${Math.round(pct * 100)}%</b><small>${s.noCard} of ${total} deals</small></div>`;
    const bar = $('[data-ring] .bar');
    new IntersectionObserver((en, o) => { if (en[0].isIntersecting) { bar.style.strokeDashoffset = String(C * (1 - pct)); o.disconnect(); } }, { threshold: 0.4 }).observe(bar.closest('.ring'));

    /* countdown */
    const ending = DD.deals.filter(d => { const n = DD.daysLeft(d); return n != null && n >= 0; })
      .sort((a, b) => DD.daysLeft(a) - DD.daysLeft(b)).slice(0, 4);
    $('[data-ending]').innerHTML = ending.length ? ending.map(d => {
      const n = DD.daysLeft(d);
      return `<li><button type="button" data-action="open" data-id="${d.id}">
        <span class="mini-ico">${DD.iconSVG(d, 16)}</span>
        <span class="row-name"><b>${esc(d.name)}</b><small>ends ${esc(DD.fmtDate(d.expires, true))}</small></span>
        <span class="days${n <= 14 ? ' urgent' : ''}">${n}<small>day${n === 1 ? '' : 's'}</small></span>
      </button></li>`;
    }).join('') : '<li class="ending-note">Nothing is about to expire.</li>';

    /* fresh */
    const fresh = DD.deals.filter(d => d.isNew).sort((a, b) => (b.added || '').localeCompare(a.added || '')).slice(0, 5);
    $('[data-fresh]').innerHTML = fresh.map(d => `
      <li><button type="button" data-action="open" data-id="${d.id}">
        <span class="mini-ico">${DD.iconSVG(d, 16)}</span>
        <span class="row-name"><b>${esc(d.name)}</b><small>${esc(d.brand)} · ${esc(DD.fmtDate(d.added))}</small></span>
        <span class="row-val">${esc(d.value)}</span>
      </button></li>`).join('');
  }

  /* ---------- store ---------- */
  function renderCats() {
    const counts = DD.counts();
    let html = [{ id: 'all', label: 'All' }, ...DD.cats].map(c =>
      `<button type="button" class="chip" style="--cc:${c.id === 'all' ? '#F2F1F7' : tone(c.id)}" data-cat="${c.id}" aria-pressed="${state.cat === c.id}">${esc(c.label)}<b>${counts[c.id] || 0}</b></button>`).join('');
    const nSaved = DD.saved.count();
    if (nSaved) html += `<button type="button" class="chip" style="--cc:#FF6FB5" data-cat="saved" aria-pressed="${state.cat === 'saved'}">Saved<b>${nSaved}</b></button>`;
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
    const c = DD.cat(d.cat) || {};
    const n = DD.daysLeft(d);
    const ending = n != null && n >= 0 && n <= 30;
    return `<article class="card${DD.bag.has(d.id) ? ' is-in' : ''}" style="--cc:${tone(d.cat)};animation-delay:${Math.min(i % PAGE, 11) * 35}ms" data-id="${d.id}">
      <button type="button" class="card-open" data-action="open" data-id="${d.id}" aria-label="View ${esc(d.name)}"></button>
      <div class="card-top">
        <span class="card-ico">${DD.iconSVG(d, 20)}</span>
        <span class="card-brand">${esc(d.brand)}<small>${esc(c.short || c.label || '')} · ${esc(DD.kinds[d.kind])}</small></span>
        ${d.isNew ? '<span class="card-tag">New</span>' : d.hot ? '<span class="card-tag hot">Hot</span>' : ''}
      </div>
      <p class="card-value${d.value.length > 5 ? ' is-long' : ''}">${esc(d.value)}</p>
      <p class="card-note">${esc(d.valueNote || DD.kinds[d.kind])}</p>
      <h3>${esc(d.name)}</h3>
      <p class="card-pitch">${esc(d.pitch)}</p>
      ${ending ? `<p class="card-end">${esc(DD.expiryLabel(d))}</p>` : ''}
      <div class="card-foot">
        <span class="card-meta">${d.card === false ? '<span class="nc">● No card</span>' : 'Card on file'}</span>
        <button type="button" class="save" data-action="save" data-id="${d.id}" aria-pressed="${DD.saved.has(d.id)}" aria-label="Save ${esc(d.name)}">${HEART}</button>
        ${grabBtn(d)}
      </div>
    </article>`;
  }
  function renderGrid(keepLimit) {
    if (!keepLimit) state.limit = PAGE;
    const list = currentList();
    const shown = list.slice(0, state.limit);
    $('[data-grid]').innerHTML = shown.length ? shown.map(cardHTML).join('') : `
      <div class="empty"><h3>Nothing in this orbit.</h3><p>Try another shelf, clear the search, or turn off “No card”.</p>
      <button type="button" class="btn btn-ghost" data-action="reset">Reset filters</button></div>`;
    const more = $('[data-more]');
    const left = list.length - state.limit;
    more.hidden = left <= 0;
    more.textContent = `Load ${Math.min(PAGE, Math.max(left, 0))} more`;
    $('[data-store-count]').textContent = list.length ? `Showing ${shown.length} of ${list.length} deal${list.length === 1 ? '' : 's'}` : '0 deals';
    const c = DD.cat(state.cat);
    $('[data-cat-blurb]').textContent = c ? c.blurb : state.cat === 'saved' ? 'Deals you saved in this browser.' : 'Everything we track. Filter it, sort it, add it to your vault.';
    $$('.chip[data-cat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === state.cat)));
    document.dispatchEvent(new CustomEvent('orbit:cat', { detail: state.cat }));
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
  function syncControls() {
    $('[data-store-q]').value = state.q;
    $('[data-store-kind]').value = state.kind;
    $('[data-store-sort]').value = state.sort;
    $('[data-store-nocard]').checked = state.noCard;
  }

  /* ---------- radar ---------- */
  async function renderRadar() {
    const list = $('[data-radar]'), st = $('[data-radar-status]');
    const r = await DD.radar();
    st.classList.toggle('snapshot', !r.live);
    st.textContent = `${r.live ? '● Live' : 'Snapshot'}${r.updated ? ' · ' + DD.timeAgo(r.updated) : ''}`;
    const items = (r.items || []).slice(0, 12);
    list.innerHTML = items.length ? items.map(it => `
      <li>
        <span class="r-pts">${Number(it.points) || 0}<small>points</small></span>
        <div>
          <a class="r-title" href="${esc(safeUrl(it.url || it.hn))}" target="_blank" rel="noopener noreferrer">${esc(it.title)}</a>
          <p class="r-meta"><span>${esc(it.host || 'news.ycombinator.com')}</span><a href="${esc(safeUrl(it.hn))}" target="_blank" rel="noopener noreferrer">${Number(it.comments) || 0} comments</a><span>${esc(DD.timeAgo(it.at))}</span></p>
        </div>
      </li>`).join('') : '<li class="r-empty">No deal chatter right now. Check back soon.</li>';
  }

  /* ---------- detail sheet ---------- */
  let sheetFocus = null;
  function openSheet(d) {
    if (!d) return;
    const sheet = $('[data-sheet]'), panel = $('[data-sheet-panel]');
    if (sheet.hidden) sheetFocus = document.activeElement;
    const n = DD.daysLeft(d);
    const host = DD.hostOf(d.url);
    const tags = [`<span class="tag">${esc(DD.kinds[d.kind])}</span>`];
    tags.push(d.card === false ? '<span class="tag ok">No card needed</span>' : '<span class="tag">Card required</span>');
    if (n != null) tags.push(`<span class="tag${n <= 14 ? ' warn' : ''}">${esc(DD.expiryLabel(d))}</span>`);
    if (d.isNew) tags.push('<span class="tag new">New this week</span>');
    panel.setAttribute('style', `--cc:${tone(d.cat)}`);
    panel.innerHTML = `
      <div class="s-hero">
        <div class="s-top">
          <span class="s-ico">${DD.iconSVG(d, 26)}</span>
          <span class="s-brand">${esc(d.brand)}<small>${esc(catLabel(d.cat))} · checked ${esc(DD.fmtDate(DD.updated, true))}</small></span>
          <button type="button" class="x" data-action="close-sheet" aria-label="Close">✕</button>
        </div>
        <p class="s-value${d.value.length > 5 ? ' is-long' : ''}">${esc(d.value)}</p>
        <p class="s-note">${esc(d.valueNote || DD.kinds[d.kind])}</p>
      </div>
      <div class="s-body">
        <h2 id="sheet-title">${esc(d.name)}</h2>
        <p class="s-pitch">${esc(d.pitch)}</p>
        <div class="tags">${tags.join('')}</div>
        <p class="s-details">${esc(d.details)}</p>
        ${(d.perks || []).length ? `<ul class="perks">${d.perks.slice(0, 4).map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
        <h3>How to claim</h3>
        <ol class="steps">${(d.steps || []).map(s => `<li><span>${esc(s)}</span></li>`).join('')}</ol>
        ${d.code ? `<div class="code"><span>Code</span><code>${esc(d.code)}</code><button type="button" class="btn btn-ghost" data-action="copy-code" data-code="${esc(d.code)}">Copy</button></div>` : ''}
        <p class="src">Source: <a href="${esc(safeUrl(d.srcUrl || d.url))}" target="_blank" rel="noopener">${esc(d.src || host)}</a></p>
      </div>
      <div class="s-actions">
        ${grabBtn(d)}
        <a class="btn btn-light" href="${esc(safeUrl(d.url))}" target="_blank" rel="noopener" data-action="claim-link" data-id="${d.id}">Claim on ${esc(host)} ↗</a>
      </div>`;
    sheet.hidden = false;
    document.documentElement.classList.add('lock');
    panel.scrollTop = 0;
    requestAnimationFrame(() => { const x = $('.x', panel); if (x) x.focus(); });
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

  /* ---------- vault ---------- */
  let bagFocus = null;
  function renderBag() {
    const items = DD.bag.items();
    const claimedN = items.filter(d => DD.claimed.has(d.id)).length;
    const total = DD.bag.total();
    $('[data-bag-empty]').hidden = items.length > 0;
    $('[data-bag-foot]').hidden = items.length === 0;
    const sum = $('[data-bag-sum]');
    sum.hidden = items.length === 0;
    sum.innerHTML = items.length ? `
      <div class="v-total"><span>Est. value</span><b>${total ? esc(DD.money(total)) : 'FREE'}</b></div>
      <div class="v-prog"><i style="width:${Math.round(claimedN / items.length * 100)}%"></i></div>
      <div class="v-meta"><span>${items.length} deal${items.length === 1 ? '' : 's'}</span><span>${claimedN}/${items.length} claimed</span></div>` : '';
    $('[data-bag-list]').innerHTML = items.map(d => {
      const c = DD.claimed.has(d.id);
      return `<li class="v-item${c ? ' is-claimed' : ''}">
        <span class="mini-ico">${DD.iconSVG(d, 18)}</span>
        <button type="button" class="v-name" data-action="open" data-id="${d.id}"><b>${esc(d.name)}</b><small>${esc(d.value)} · ${esc(d.brand)}</small></button>
        <span class="v-acts">
          <a class="v-claim" href="${esc(safeUrl(d.url))}" target="_blank" rel="noopener" data-action="claim-link" data-id="${d.id}">${c ? '✓ Claimed' : 'Claim ↗'}</a>
          <button type="button" class="v-x" data-action="remove" data-id="${d.id}" aria-label="Remove ${esc(d.name)}">✕</button>
        </span>
      </li>`;
    }).join('');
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
    requestAnimationFrame(() => { const b = $('.v-head .x'); if (b) b.focus(); });
  }
  function closeBag() {
    const dr = $('[data-drawer]');
    if (dr.hidden) return;
    dr.hidden = true;
    if ($('[data-sheet]').hidden) document.documentElement.classList.remove('lock');
    if (bagFocus && bagFocus.focus && document.contains(bagFocus)) bagFocus.focus();
  }

  /* ---------- grab ---------- */
  function bump() { $$('.nav-vault').forEach(b => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }); }
  function fly(fromEl, d) {
    const target = $('.nav-vault');
    if (!fromEl || !target || DD.reducedMotion() || !Element.prototype.animate) { bump(); return; }
    const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
    const dot = document.createElement('div');
    dot.className = 'fly';
    dot.innerHTML = DD.iconSVG(d, 20);
    dot.style.left = (a.left + a.width / 2 - 23) + 'px';
    dot.style.top = (a.top + a.height / 2 - 23) + 'px';
    document.body.appendChild(dot);
    const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    const anim = dot.animate([
      { transform: 'translate(0,0) scale(.5)', opacity: 0 },
      { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 90}px) scale(1.1)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${dx}px, ${dy}px) scale(.3)`, opacity: 0.7 }
    ], { duration: 700, easing: 'cubic-bezier(.5,0,.3,1)' });
    anim.onfinish = () => { dot.remove(); bump(); };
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
    toast(`${d.name} is in your vault`, { label: 'View vault', fn: openBag });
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
        toast(on ? 'Saved' : 'Removed from saved');
        if (state.cat === 'saved' && !DD.saved.count()) state.cat = 'all';
        renderCats();
        if (state.cat === 'saved') renderGrid(true);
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
        toast('Vault cleared', { label: 'Undo', fn: () => prev.forEach(x => DD.bag.add(x)) });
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
  document.addEventListener('orbit:pick', e => setCat(e.detail, true));

  let qTimer = 0;
  $('[data-store-q]').addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = e.target.value.trim(); renderGrid(); }, 120); });
  $('[data-store-kind]').addEventListener('change', e => { state.kind = e.target.value; renderGrid(); });
  $('[data-store-sort]').addEventListener('change', e => { state.sort = e.target.value; renderGrid(); });
  $('[data-store-nocard]').addEventListener('change', e => { state.noCard = e.target.checked; renderGrid(); });
  $('[data-more]').addEventListener('click', () => { state.limit += PAGE; renderGrid(true); });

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

  window.ORBIT = { colors: CAT };

  /* ---------- boot ---------- */
  $$('[data-kbd]').forEach(k => { k.textContent = isMac ? '⌘K' : 'Ctrl K'; });
  renderStats();
  renderIndex();
  renderKinds();
  renderCats();
  syncControls();
  renderGrid();
  syncGrab();
  renderRadar();

  const deep = new URLSearchParams(location.search).get('deal');
  if (deep && DD.get(deep)) openSheet(DD.get(deep));
})();
