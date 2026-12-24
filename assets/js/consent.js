/* Analytics consent for the main site (not loaded on tool pages, which carry no analytics).
   - Google Analytics 4 is off until the visitor accepts. gtag.js is not even downloaded before that,
     so nothing identifying is sent to Google before consent.
   - Google Consent Mode v2 defaults (all four signals "denied") are set in _includes/head.html.
     Only analytics_storage is ever granted; ad_storage, ad_user_data and ad_personalization stay denied.
   - The choice is stored in localStorage under "kj-consent" ("granted" or "denied").
   - A Global Privacy Control or Do Not Track signal means "denied": no banner, no analytics, and an
     earlier "granted" is overridden.
   - The footer "Privacy settings" button (data-consent-open) reopens the banner.
   Also handles the reset buttons on /privacy/ (data-reset). */
(function () {
  'use strict';
  var KEY = 'kj-consent';
  var ID = window.kjGAId;                       // set in head.html on production pages only
  var signal = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' ||
    window.doNotTrack === '1' || navigator.msDoNotTrack === '1';
  var banner = null, opener = null, loaded = false;

  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* storage unavailable: choice lasts for this page only */ } }
  function gtag() { window.dataLayer = window.dataLayer || []; window.dataLayer.push(arguments); }

  function loadGA() {
    if (!ID || loaded) return;
    loaded = true;
    gtag('consent', 'update', { analytics_storage: 'granted' });
    gtag('js', new Date());
    gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ID);
    document.head.appendChild(s);
  }
  function clearGACookies() {
    var host = location.hostname.split('.'), domains = ['', location.hostname];
    for (var i = 1; i < host.length - 1; i++) domains.push('.' + host.slice(i).join('.'));
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (n === '_ga' || n.indexOf('_ga_') === 0 || n === '_gid' || n === '_gat') {
        domains.forEach(function (d) { document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (d ? '; domain=' + d : ''); });
      }
    });
  }
  function decide(v) {
    write(v);
    if (v === 'granted') loadGA();
    else { if (ID) gtag('consent', 'update', { analytics_storage: 'denied' }); clearGACookies(); }
    close(true);
  }

  function close(restoreFocus) {
    if (!banner) return;
    banner.remove(); banner = null;
    if (restoreFocus && opener && document.contains(opener)) opener.focus();
    opener = null;
  }
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text) n.textContent = text;
    return n;
  }
  function open(userInitiated) {
    if (banner) return;
    opener = userInitiated ? document.activeElement : null;
    var priv = (document.documentElement.getAttribute('data-privacy-url')) || '/privacy/';
    banner = el('section', { 'class': 'kj-consent', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'kjConsentT', tabindex: '-1' });
    banner.appendChild(el('h2', { id: 'kjConsentT' }, 'Analytics and privacy'));
    var p = el('p');
    var actions = el('div', { 'class': 'kj-consent-actions' });
    if (signal) {
      p.textContent = 'Your browser is sending a Global Privacy Control or Do Not Track signal, so analytics is off and nothing is sent to Google Analytics.';
      var ok = el('button', { type: 'button', 'class': 'kj-consent-btn' }, 'Close');
      ok.addEventListener('click', function () { close(true); });
      actions.appendChild(ok);
    } else {
      p.textContent = 'I would like to use Google Analytics to see which pages are read. It sets cookies and is off until you choose. Advertising features stay off either way.';
      var yes = el('button', { type: 'button', 'class': 'kj-consent-btn' }, 'Accept analytics');
      var no = el('button', { type: 'button', 'class': 'kj-consent-btn' }, 'Reject analytics');
      yes.addEventListener('click', function () { decide('granted'); });
      no.addEventListener('click', function () { decide('denied'); });
      actions.appendChild(yes); actions.appendChild(no);
    }
    var a = el('a', { href: priv }, 'Read the privacy page');
    p.appendChild(document.createTextNode(' ')); p.appendChild(a); p.appendChild(document.createTextNode('.'));
    banner.appendChild(p); banner.appendChild(actions);
    banner.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(true); });
    document.body.appendChild(banner);
    if (userInitiated) banner.focus();
  }

  /* ---------- start-up ---------- */
  if (ID) {
    var saved = read();
    if (signal) { if (saved === 'granted') write('denied'); }
    else if (saved === 'granted') loadGA();
    else if (saved !== 'denied') open(false);
  }
  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-consent-open]');
    if (o) { e.preventDefault(); close(false); open(true); return; }
    var r = e.target.closest('[data-reset]');
    if (!r) return;
    e.preventDefault();
    var all = r.getAttribute('data-reset') === 'all', n = 0;
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf('kj-') !== 0) return;
        var mine = k === 'kj-p13n' || k === 'kj-learn-v1';
        if (all || mine) { localStorage.removeItem(k); n++; }
      });
      if (all) Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf('kj-') === 0) sessionStorage.removeItem(k); });
    } catch (err) { /* storage unavailable */ }
    var out = document.getElementById(r.getAttribute('aria-describedby') || 'resetStatus');
    if (out) out.textContent = n ? 'Done. Removed ' + n + ' saved item' + (n === 1 ? '' : 's') + ' from this browser.' : 'Nothing was saved in this browser, so there is nothing to remove.';
  });
})();
