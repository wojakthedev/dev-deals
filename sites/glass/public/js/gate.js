/* DevDeals · follow gate. Shown once per browser until the visitor follows on X. */
(function () {
  'use strict';
  var KEY = 'dd_unlocked_v1';
  var HANDLE = 'wojakthedev';
  var TG = 'https://t.me/WojakDevAI';
  try { if (localStorage.getItem(KEY) === '1') return; } catch (e) { return; }
  // Let crawlers and link previews see the page.
  if (/bot|crawl|spider|slurp|preview|lighthouse/i.test(navigator.userAgent)) return;

  var X_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M18.9 1.2h3.7l-8 9.2 9.4 12.4h-7.4l-5.8-7.6-6.6 7.6H.5L9 13 0 1.2h7.6l5.2 6.9zm-1.3 19.4h2L6.5 3.3H4.3z"/></svg>';
  var BELL = '<svg viewBox="0 0 24 24" width="SZ" height="SZ" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var LOCK = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  var UNLOCK = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.8-1.2"/></svg>';
  var TG_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13 1.4 11.5c-1-.3-1.1-1 .2-1.5L20.5 2.8c.9-.3 1.6.2 1.4 1.5z"/></svg>';

  function build() {
    var root = document.createElement('div');
    root.className = 'gate';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'gate-title');
    root.innerHTML =
      '<div class="gate-card">' +
        '<img class="gate-logo" src="/favicon.svg" alt="" width="64" height="64">' +
        '<span class="gate-eyebrow">DevDeals · by Wojak</span>' +
        '<h2 id="gate-title">Unlock the <em>deals</em></h2>' +
        '<p class="gate-lede">Follow <b>@' + HANDLE + '</b> on X to open every free AI model, credit and student offer on DevDeals.</p>' +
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
        '<div class="gate-progress" aria-hidden="true"><i></i></div>' +
        '<button class="gate-go" type="button" disabled>' + LOCK + ' Follow to unlock</button>' +
        '<small class="gate-count">0/1 followed · it\u2019s free, forever</small>' +
        '<a class="gate-tg" href="' + TG + '" target="_blank" rel="noopener">' + TG_SVG + ' Join the Telegram for new drops <em>optional</em></a>' +
      '</div>';

    var follow = root.querySelector('[data-follow]');
    var go = root.querySelector('.gate-go');
    follow.addEventListener('click', function () {
      setTimeout(function () {
        root.querySelector('[data-row="x"]').classList.add('done');
        follow.classList.add('ghost');
        follow.innerHTML = CHECK + ' Followed';
        root.querySelector('.gate-progress i').style.width = '100%';
        root.querySelector('.gate-count').textContent = '1/1 followed \u00b7 it\u2019s free, forever';
        go.disabled = false;
        go.innerHTML = UNLOCK + ' Enter DevDeals';
        go.focus({ preventScroll: true });
      }, 800);
    });
    go.addEventListener('click', function () {
      try { localStorage.setItem(KEY, '1'); } catch (e) {}
      root.classList.add('out');
      document.documentElement.classList.remove('gated');
      setTimeout(function () { root.remove(); }, 320);
    });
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

  if (document.body) build();
  else document.addEventListener('DOMContentLoaded', build);
})();
