/* DevDeals core: data, bag, search, radar, command palette.
   Every site skin loads this, then renders its own UI on top. */
(function () {
  'use strict';
  const D = window.DEVDEALS;
  if (!D) { console.error('DEVDEALS data missing'); return; }

  const SITE = window.DD_SITE || 'devdeals';
  const byId = new Map(D.deals.map(d => [d.id, d]));
  const catById = new Map(D.cats.map(c => [c.id, c]));
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const store = {
    get(k, fallback) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } }
  };

  const subs = new Set();
  const emit = (type, detail) => subs.forEach(fn => { try { fn(type, detail); } catch (e) { console.error(e); } });

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function makeList(key) {
    let ids = store.get(key, []).filter(id => byId.has(id));
    return {
      ids: () => ids.slice(),
      items: () => ids.map(id => byId.get(id)),
      has: id => ids.includes(id),
      count: () => ids.length,
      add(id) { if (byId.has(id) && !ids.includes(id)) { ids.push(id); store.set(key, ids); emit(key.split(':')[1], { op: 'add', id }); } },
      remove(id) { if (ids.includes(id)) { ids = ids.filter(x => x !== id); store.set(key, ids); emit(key.split(':')[1], { op: 'remove', id }); } },
      toggle(id) { this.has(id) ? this.remove(id) : this.add(id); return this.has(id); },
      clear() { ids = []; store.set(key, ids); emit(key.split(':')[1], { op: 'clear' }); },
      total: () => ids.reduce((s, id) => s + ((byId.get(id) || {}).usd || 0), 0)
    };
  }

  const bag = makeList(SITE + ':bag');
  const saved = makeList(SITE + ':saved');
  const claimed = makeList(SITE + ':claimed');

  function parseDate(s) { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 23, 59, 59); }
  const TODAY = new Date();

  function daysLeft(deal) {
    const e = parseDate(deal.expires);
    if (!e) return null;
    return Math.ceil((e - TODAY) / 86400000);
  }

  function fmtDate(s, withYear) {
    const d = parseDate(s); if (!d) return '';
    return `${MONTHS[d.getMonth()]} ${d.getDate()}${withYear ? ', ' + d.getFullYear() : ''}`;
  }

  function expiryLabel(deal) {
    const n = daysLeft(deal);
    if (n == null) return 'Ongoing';
    if (n < 0) return 'Ended';
    if (n === 0) return 'Ends today';
    if (n <= 14) return `${n} day${n === 1 ? '' : 's'} left`;
    return `Until ${fmtDate(deal.expires, true)}`;
  }

  function money(n, compact = true) {
    if (!n) return '$0';
    if (compact && n >= 1e6) return '$' + (n / 1e6).toFixed(n >= 1e7 ? 0 : 2).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') + 'M';
    if (compact && n >= 1e4) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + n.toLocaleString('en-US');
  }

  function haystack(d) {
    const c = catById.get(d.cat) || {};
    return [d.name, d.brand, d.pitch, d.value, d.valueNote, c.label, D.kinds[d.kind], (d.tags || []).join(' '), (d.perks || []).join(' ')].join(' ').toLowerCase();
  }
  const HAY = new Map(D.deals.map(d => [d.id, haystack(d)]));

  function matchScore(d, q) {
    if (!q) return 1;
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hay = HAY.get(d.id);
    let s = 0;
    for (const t of terms) {
      if (!hay.includes(t)) return 0;
      if (d.name.toLowerCase().includes(t)) s += 5;
      if (d.brand.toLowerCase().includes(t)) s += 4;
      s += 1;
    }
    return s;
  }

  const SORTS = {
    hot: (a, b) => (b.hot - a.hot) || (b.isNew - a.isNew) || (b.usd - a.usd) || a.name.localeCompare(b.name),
    value: (a, b) => (b.usd - a.usd) || (b.hot - a.hot) || a.name.localeCompare(b.name),
    new: (a, b) => (b.added || '').localeCompare(a.added || '') || (b.hot - a.hot),
    ending: (a, b) => {
      const da = daysLeft(a), db = daysLeft(b);
      if (da == null && db == null) return b.hot - a.hot;
      if (da == null) return 1; if (db == null) return -1; return da - db;
    },
    az: (a, b) => a.name.localeCompare(b.name)
  };

  function filter({ cat = 'all', kind = 'all', q = '', sort = 'hot', noCard = false, onlyNew = false } = {}) {
    let list = D.deals.filter(d =>
      (cat === 'all' || d.cat === cat) &&
      (kind === 'all' || d.kind === kind) &&
      (!noCard || d.card === false) &&
      (!onlyNew || d.isNew)
    );
    if (q && q.trim()) {
      list = list.map(d => [d, matchScore(d, q.trim())]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([d]) => d);
      return list;
    }
    return list.slice().sort(SORTS[sort] || SORTS.hot);
  }

  function counts() {
    const out = { all: D.deals.length };
    for (const c of D.cats) out[c.id] = 0;
    for (const d of D.deals) out[d.cat] = (out[d.cat] || 0) + 1;
    return out;
  }

  function stats() {
    const total = D.deals.reduce((s, d) => s + (d.usd || 0), 0);
    return {
      deals: D.deals.length,
      totalUsd: total,
      noCard: D.deals.filter(d => d.card === false).length,
      fresh: D.deals.filter(d => d.isNew).length,
      open: D.deals.filter(d => d.kind === 'open').length,
      cats: D.cats.length,
      updated: D.updated,
      updatedLabel: fmtDate(D.updated, true)
    };
  }

  function iconSVG(deal, size = 24, cls = 'dd-ico') {
    const p = deal.icon && D.icons && D.icons[deal.icon];
    if (p) return `<svg class="${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false"><path fill="currentColor" d="${p}"/></svg>`;
    if (deal.logo) return `<img class="${cls} dd-logo" src="${esc(deal.logo)}" width="${size}" height="${size}" alt="" loading="lazy" decoding="async">`;
    return `<span class="${cls} dd-mono" aria-hidden="true">${esc(deal.mono || deal.brand.slice(0, 2))}</span>`;
  }

  const MARK_D = 'M21 9H33A23 23 0 0 1 33 55H21A2.5 2.5 0 0 1 18.9825 53.9763L3.9825 33.4763A2.5 2.5 0 0 1 3.9825 30.5237L18.9825 10.0237A2.5 2.5 0 0 1 21 9ZM23.4 32A4.4 4.4 0 1 0 14.6 32A4.4 4.4 0 1 0 23.4 32ZM32.83 44.16L43.83 22.16A2.6 2.6 0 0 0 39.17 19.84L28.17 41.84A2.6 2.6 0 0 0 32.83 44.16ZM48.6 40A3.6 3.6 0 1 0 41.4 40A3.6 3.6 0 1 0 48.6 40Z';
  function markSVG(size = 28, cls = 'dd-mark', fill = 'currentColor') {
    return `<svg class="${cls}" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><path fill="${fill}" fill-rule="evenodd" transform="translate(2.25 0)" d="${MARK_D}"/></svg>`;
  }

  function timeAgo(iso) {
    const s = (Date.now() - Date.parse(iso)) / 1000;
    if (!isFinite(s)) return '';
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + 'm ago';
    if (s < 86400) return Math.round(s / 3600) + 'h ago';
    return Math.round(s / 86400) + 'd ago';
  }

  async function radar() {
    const snap = (D.radar && D.radar.items) || [];
    if (location.protocol === 'file:') return { live: false, items: snap, updated: D.radar && D.radar.updated };
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 7000);
      const r = await fetch('/api/radar', { signal: ctl.signal, headers: { accept: 'application/json' } });
      clearTimeout(t);
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      if (!j.items || !j.items.length) throw new Error('empty');
      return { live: true, items: j.items, updated: j.updated };
    } catch {
      return { live: false, items: snap, updated: D.radar && D.radar.updated };
    }
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove(); return ok;
    }
  }

  function markdown(items) {
    const lines = ['# My DevDeals haul', ''];
    for (const d of items) {
      lines.push(`- [ ] **${d.name}** (${d.brand}): ${d.value}${d.valueNote ? ' ' + d.valueNote : ''}. ${d.url}${d.code ? ` (code: ${d.code})` : ''}`);
    }
    lines.push('', `Grabbed on DevDeals, ${new Date().toDateString()}`);
    return lines.join('\n');
  }

  function claim(deal) {
    claimed.add(deal.id);
    window.open(deal.url, '_blank', 'noopener');
  }

  /* ---------- Command palette (skinned by each site via .ddk classes) ---------- */
  function palette({ onOpen, onGrab, placeholder } = {}) {
    const root = document.createElement('div');
    root.className = 'ddk';
    root.hidden = true;
    root.innerHTML = `
      <div class="ddk-backdrop" data-close></div>
      <div class="ddk-panel" role="dialog" aria-modal="true" aria-label="Search deals">
        <label class="ddk-field">
          <span class="ddk-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>
          <input class="ddk-input" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(placeholder || `Search ${D.deals.length} deals…`)}" aria-label="Search deals">
          <kbd class="ddk-esc">esc</kbd>
        </label>
        <ul class="ddk-list" role="listbox"></ul>
        <div class="ddk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>⇧</kbd><kbd>↵</kbd> grab</span></div>
      </div>`;
    document.body.appendChild(root);
    const input = root.querySelector('.ddk-input');
    const list = root.querySelector('.ddk-list');
    let results = [], active = 0, lastFocus = null;

    function render() {
      const q = input.value.trim();
      results = q ? filter({ q }).slice(0, 8) : filter({ sort: 'hot' }).slice(0, 8);
      active = Math.min(active, Math.max(0, results.length - 1));
      list.innerHTML = results.length ? results.map((d, i) => `
        <li class="ddk-item${i === active ? ' is-active' : ''}" role="option" aria-selected="${i === active}" data-i="${i}" style="--c1:${d.color};--c2:${d.color2}">
          <span class="ddk-icon">${iconSVG(d, 18)}</span>
          <span class="ddk-text"><b>${esc(d.name)}</b><small>${esc(d.brand)} · ${esc((catById.get(d.cat) || {}).label)}</small></span>
          <span class="ddk-value">${esc(d.value)}</span>
        </li>`).join('') : `<li class="ddk-empty">No deals match “${esc(q)}”. Try “gpu”, “students” or “free”.</li>`;
    }
    function open() { lastFocus = document.activeElement; root.hidden = false; document.documentElement.classList.add('ddk-open'); input.value = ''; active = 0; render(); requestAnimationFrame(() => input.focus()); }
    function close() { root.hidden = true; document.documentElement.classList.remove('ddk-open'); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
    function choose(i, grab) { const d = results[i]; if (!d) return; close(); if (grab && onGrab) onGrab(d); else if (onOpen) onOpen(d); }

    input.addEventListener('input', () => { active = 0; render(); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); active = (active + 1) % Math.max(results.length, 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = (active - 1 + results.length) % Math.max(results.length, 1); render(); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(active, e.shiftKey); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    list.addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) choose(+li.dataset.i, false); });
    list.addEventListener('mousemove', e => { const li = e.target.closest('[data-i]'); if (li && +li.dataset.i !== active) { active = +li.dataset.i; render(); } });
    root.addEventListener('click', e => { if (e.target.hasAttribute('data-close')) close(); });
    document.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); root.hidden ? open() : close(); }
      else if (e.key === '/' && root.hidden && !/input|textarea|select/i.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); open(); }
    });
    return { open, close, el: root };
  }

  /* ---------- Small helpers shared by skins ---------- */
  function trapFocus(container, e) {
    if (e.key !== 'Tab') return;
    const f = [...container.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(el => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function countUp(el, to, { dur = 1400, fmt = n => Math.round(n).toLocaleString('en-US') } = {}) {
    if (!el) return;
    if (reducedMotion()) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    const step = t => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(to * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } }

  window.DD = {
    data: D, deals: D.deals, cats: D.cats, kinds: D.kinds, updated: D.updated,
    get: id => byId.get(id), cat: id => catById.get(id),
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
    bag, saved, claimed,
    filter, counts, stats, daysLeft, expiryLabel, fmtDate, money, iconSVG, markSVG, MARK_D,
    timeAgo, radar, copy, markdown, claim, palette, esc, trapFocus, reducedMotion, countUp, hostOf
  };
})();
