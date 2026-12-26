/* DevDeals · follow popup. Optional and closable, and the same for every visitor and crawler.
   Opens after a scroll or 10 seconds. Closing it hides it for 7 days; following hides it for good. */
(function () {
  'use strict';
  var KEY = 'dd_unlocked_v1';
  var CLOSED = 'dd_gate_closed_v1';
  var WEEK = 7 * 24 * 60 * 60 * 1000;
  var HANDLE = 'wojakthedev';
  var TG = 'https://t.me/WojakDevAI';
  try {
    if (localStorage.getItem(KEY) === '1') return;
    if (Date.now() - Number(localStorage.getItem(CLOSED) || 0) < WEEK) return;
  } catch (e) { return; }

  var X_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M18.9 1.2h3.7l-8 9.2 9.4 12.4h-7.4l-5.8-7.6-6.6 7.6H.5L9 13 0 1.2h7.6l5.2 6.9zm-1.3 19.4h2L6.5 3.3H4.3z"/></svg>';
  var BELL = '<svg viewBox="0 0 24 24" width="SZ" height="SZ" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var TG_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13 1.4 11.5c-1-.3-1.1-1 .2-1.5L20.5 2.8c.9-.3 1.6.2 1.4 1.5z"/></svg>';

  function build() {
    var root = document.createElement('div');
    root.className = 'gate';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'gate-title');
    root.innerHTML =
      '<div class="gate-card">' +
        '<button class="gate-close" type="button" aria-label="Close">' + CLOSE + '</button>' +
        '<img class="gate-logo" src="/favicon.svg" alt="" width="64" height="64">' +
        '<span class="gate-eyebrow">DevDeals · by Wojak</span>' +
        '<h2 id="gate-title">Never miss a <em>deal</em></h2>' +
        '<p class="gate-lede">Follow <b>@' + HANDLE + '</b> on X for new free AI models, credits and student offers. Every deal here is open either way.</p>' +
        '<div class="gate-row" data-row="x">' +
          '<span class="gate-av"><span>W</span><img src="https://unavatar.io/x/' + HANDLE + '" alt="" onerror="this.remove()"></span>' +
          '<span class="gate-who"><b>Wojak</b><span>@' + HANDLE + '</span></span>' +
          '<a class="gate-btn" data-follow href="https://x.com/intent/follow?screen_name=' + HANDLE + '" target="_blank" rel="noopener">' + X_SVG + ' Follow</a>' +
        '</div>' +
        '<div class="gate-row">' +
          '<span class="gate-bell">' + BELL.replace(/SZ/g, '19') + '</span>' +
          '<span class="gate-who"><b>Notifications</b><span>Get every new drop first</span></span>' +
          '<a class="gate-btn" href="https://x.com/' + HANDLE + '" target="_blank" rel="noopener">' + BELL.replace(/SZ/g, '14') + ' Turn on</a>' +
        '</div>' +
        '<button class="gate-go" type="button">Continue to the deals</button>' +
        '<a class="gate-tg" href="' + TG + '" target="_blank" rel="noopener">' + TG_SVG + ' Join the Telegram for new drops <em>optional</em></a>' +
      '</div>';

    var follow = root.querySelector('[data-follow]');
    var go = root.querySelector('.gate-go');
    var before = document.activeElement;
    var followed = false;
    function close() {
      try { localStorage.setItem(followed ? KEY : CLOSED, followed ? '1' : String(Date.now())); } catch (e) {}
      document.removeEventListener('keydown', onEsc);
      root.classList.add('out');
      document.documentElement.classList.remove('gated');
      if (before && before.focus) before.focus({ preventScroll: true });
      setTimeout(function () { root.remove(); }, 320);
    }
    function onEsc(e) { if (e.key === 'Escape') close(); }
    follow.addEventListener('click', function () {
      followed = true;
      try { localStorage.setItem(KEY, '1'); } catch (e) {}
      setTimeout(function () {
        root.querySelector('[data-row="x"]').classList.add('done');
        follow.classList.add('ghost');
        follow.innerHTML = CHECK + ' Followed';
        go.focus({ preventScroll: true });
      }, 800);
    });
    go.addEventListener('click', close);
    root.querySelector('.gate-close').addEventListener('click', close);
    root.addEventListener('click', function (e) { if (e.target === root) close(); });
    document.addEventListener('keydown', onEsc);
    // Keep keyboard focus inside the dialog.
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = Array.prototype.filter.call(root.querySelectorAll('a,button'), function (el) { return !el.disabled; });
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    document.documentElement.classList.add('gated');
    document.body.appendChild(root);
    follow.focus({ preventScroll: true });
  }

  var timer;
  function busy() {
    var el = document.activeElement;
    return document.hidden || document.documentElement.classList.contains('lock') || (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  }
  function open() {
    clearTimeout(timer);
    // Never interrupt someone who is typing or has a deal or the bag open.
    if (busy()) { timer = setTimeout(open, 3000); return; }
    window.removeEventListener('scroll', onScroll);
    build();
  }
  function onScroll() { if (window.scrollY > window.innerHeight * 0.6) open(); }
  window.addEventListener('scroll', onScroll, { passive: true });
  timer = setTimeout(open, 10000);
})();
