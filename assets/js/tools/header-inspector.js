/* HTTP cache and security header inspector.
   Paste `curl -I` / `curl -sIL` / `curl -v` output or headers copied from browser DevTools. Everything runs in the browser.
   Sources used for the rules:
   - RFC 9111 (HTTP caching) and RFC 9110 for Cache-Control, Age, Expires, Vary, validators.
   - MDN: Content-Security-Policy, Strict-Transport-Security, X-Content-Type-Options, X-Frame-Options, Referrer-Policy,
     Permissions-Policy, X-XSS-Protection (deprecated), Set-Cookie (Secure, HttpOnly, SameSite, __Host-/__Secure- prefixes).
   - OWASP Secure Headers Project for the recommended response headers.
   - Adobe Experience League, "Configuring Traffic at the CDN": responseTransformations with `type: set|unset` and `respHeader`.
   A header grade is a hygiene check, not a security audit. */
(function (root) {
  'use strict';

  var MAX_INPUT = 300000;
  var NAME_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

  /* ---------- parsing ---------- */
  function parseInput(text) {
    text = String(text == null ? '' : text);
    var truncated = text.length > MAX_INPUT;
    if (truncated) text = text.slice(0, MAX_INPUT);
    var lines = text.replace(/\r\n?/g, '\n').split('\n');
    var responses = [], cur = null, last = null, ignored = 0;
    function start(status, version, reason) {
      cur = { status: status, version: version || '', reason: reason || '', headers: [] };
      responses.push(cur); last = null;
    }
    lines.forEach(function (raw) {
      if (!raw.trim()) { last = null; return; }
      if (/^\s*[>*{}%]/.test(raw)) { ignored++; return; }       // curl -v request lines, notes and progress output
      var line = raw.replace(/^<\s?/, '');
      if (/^[ \t]+\S/.test(line) && last) { last.value += ' ' + line.trim(); return; }   // folded header value
      var m = line.trim().match(/^HTTP\/(\d(?:\.\d)?)\s+(\d{3})(?:\s+(.*))?$/i);
      if (m) { start(parseInt(m[2], 10), m[1], m[3] || ''); return; }
      m = line.trim().match(/^:status:\s*(\d{3})\b/);
      if (m) { if (!cur || cur.headers.length) start(parseInt(m[1], 10), '2'); else cur.status = parseInt(m[1], 10); return; }
      var i = line.indexOf(':');
      if (i > 0) {
        var name = line.slice(0, i).trim(), value = line.slice(i + 1).trim();
        if (NAME_RE.test(name) && !(/^https?$/i.test(name) && /^\/\//.test(value))) {
          if (!cur) start(null);
          last = { name: name.toLowerCase(), raw: name, value: value };
          cur.headers.push(last);
          return;
        }
      }
      ignored++;
    });
    responses.forEach(function (r) {
      r.map = {};
      r.headers.forEach(function (h) { (r.map[h.name] = r.map[h.name] || []).push(h.value); });
    });
    return { responses: responses, ignored: ignored, truncated: truncated };
  }
  function get(r, name) { return r.map[name] || []; }
  function first(r, name) { return (r.map[name] || [])[0]; }
  function splitList(values) {
    var out = [];
    [].concat(values || []).forEach(function (v) {
      var cur = '', q = false;
      for (var i = 0; i < v.length; i++) {
        var c = v[i];
        if (c === '"') q = !q;
        if (c === ',' && !q) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += c;
      }
      if (cur.trim()) out.push(cur.trim());
    });
    return out;
  }
  /* Cache-Control and Surrogate-Control: a list of directives, each with an optional value. */
  function parseDirectives(values) {
    var map = {}, invalid = [];
    splitList(values).forEach(function (d) {
      var eq = d.indexOf('='), name = (eq > -1 ? d.slice(0, eq) : d).trim().toLowerCase(), val = eq > -1 ? d.slice(eq + 1).trim().replace(/^"|"$/g, '') : true;
      if (!name) return;
      if (/^(max-age|s-maxage|stale-while-revalidate|stale-if-error|min-fresh|max-stale)$/.test(name) && val !== true && !/^\d+$/.test(val)) invalid.push(name + '=' + val);
      if (!(name in map)) map[name] = val;
    });
    return { has: map, invalid: invalid };
  }
  var num = function (v) { return typeof v === 'string' && /^\d+$/.test(v) ? parseInt(v, 10) : null; };
  /* Date.parse accepts almost anything (even "0"), so accept only the three formats RFC 9110 allows. */
  var DAYS = '(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)', MON = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)';
  var HTTP_DATE = [
    new RegExp('^' + DAYS + ', \\d{2} ' + MON + ' \\d{4} \\d{2}:\\d{2}:\\d{2} GMT$'),
    new RegExp('^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \\d{2}-' + MON + '-\\d{2} \\d{2}:\\d{2}:\\d{2} GMT$'),
    new RegExp('^' + DAYS + ' ' + MON + ' [ \\d]\\d \\d{2}:\\d{2}:\\d{2} \\d{4}$')
  ];
  function parseHttpDate(v) {
    v = String(v || '').trim();
    if (!HTTP_DATE.some(function (re) { return re.test(v); })) return NaN;
    return Date.parse(/GMT$/.test(v) ? v : v + ' GMT');
  }
  function fmtDur(s) {
    if (s == null) return 'unknown';
    if (s === 0) return '0 seconds';
    var parts = [], units = [['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
    var rest = s;
    units.forEach(function (u) { var n = Math.floor(rest / u[1]); if (n) { parts.push(n + ' ' + u[0] + (n > 1 ? 's' : '')); rest -= n * u[1]; } });
    return parts.slice(0, 2).join(' ') + (s >= 60 ? ' (' + s + ' s)' : '');
  }

  /* ---------- cache ---------- */
  var CDN_SIGNS = [
    { name: 'Fastly', test: function (r) { return /cache-/i.test(first(r, 'x-served-by') || '') || !!first(r, 'x-timer') || /varnish/i.test(first(r, 'via') || '') || !!first(r, 'fastly-io-info'); },
      note: 'Fastly signals. The Adobe-managed CDN on AEM as a Cloud Service is built on Fastly.' },
    { name: 'Amazon CloudFront', test: function (r) { return !!first(r, 'x-amz-cf-id') || !!first(r, 'x-amz-cf-pop') || /cloudfront/i.test((first(r, 'via') || '') + (first(r, 'x-cache') || '')); } },
    { name: 'Cloudflare', test: function (r) { return !!first(r, 'cf-ray') || !!first(r, 'cf-cache-status') || /cloudflare/i.test(first(r, 'server') || ''); } },
    { name: 'Akamai', test: function (r) { return /akamai/i.test(first(r, 'server') || '') || Object.keys(r.map).some(function (n) { return /^(x-akamai|akamai-)/.test(n); }) || /TCP_(HIT|MISS|MEM_HIT|REFRESH)/i.test(first(r, 'x-cache') || ''); } },
    { name: 'Azure Front Door', test: function (r) { return !!first(r, 'x-azure-ref'); } },
    { name: 'Vercel', test: function (r) { return !!first(r, 'x-vercel-cache') || !!first(r, 'x-vercel-id'); } },
    { name: 'Netlify', test: function (r) { return !!first(r, 'x-nf-request-id'); } },
    { name: 'Varnish', test: function (r) { return !!first(r, 'x-varnish') || /varnish/i.test(first(r, 'via') || ''); } },
    { name: 'AEM Dispatcher vhost marker', test: function (r) { return !!first(r, 'x-vhost'); }, note: 'The x-vhost header is set by the default AEM Dispatcher virtual host configuration (for example "publish"). It is a convention, not a guarantee.' }
  ];
  var isHit = function (v) { return /(^|[^a-z])hit([^a-z]|$)/i.test(v); };
  var isMiss = function (v) { return /(^|[^a-z])(miss|expired|dynamic|bypass|revalidated|stale)([^a-z]|$)/i.test(v); };
  function cacheStatus(r) {
    var cands = [['x-cache', get(r, 'x-cache')], ['cf-cache-status', get(r, 'cf-cache-status')], ['x-vercel-cache', get(r, 'x-vercel-cache')], ['x-cache-status', get(r, 'x-cache-status')]];
    var st = get(r, 'server-timing').join(',').match(/cdn-cache;\s*desc="?([A-Za-z-]+)/i);
    if (st) cands.push(['server-timing', [st[1]]]);
    for (var i = 0; i < cands.length; i++) {
      var v = cands[i][1].join(', ');
      if (!v) continue;
      var kind = isHit(v) && !isMiss(v) ? 'hit' : isMiss(v) && !isHit(v) ? 'miss' : isHit(v) && isMiss(v) ? 'mixed' : 'unknown';
      return { header: cands[i][0], value: v, kind: kind };
    }
    return null;
  }
  var CACHEABLE_STATUS = { 200: 1, 203: 1, 204: 1, 206: 1, 300: 1, 301: 1, 308: 1, 404: 1, 405: 1, 410: 1, 414: 1, 501: 1 };

  function analyseCache(r) {
    var cc = parseDirectives(get(r, 'cache-control')), sc = parseDirectives(get(r, 'surrogate-control'));
    var has = cc.has, findings = [], date = first(r, 'date'), expires = first(r, 'expires');
    var ref = date && !isNaN(parseHttpDate(date)) ? parseHttpDate(date) : Date.now();
    var age = get(r, 'age').length ? num(get(r, 'age')[0].trim()) : null;
    var vary = splitList(get(r, 'vary')).map(function (v) { return v.toLowerCase(); });
    var validators = { etag: first(r, 'etag'), lastModified: first(r, 'last-modified') };
    var privateFull = has['private'] === true, noStore = 'no-store' in has, noCache = 'no-cache' in has;
    var hasCookie = get(r, 'set-cookie').length > 0;

    var browser = null, shared = null, expSecs = null, expInvalid = false;
    if (expires) { var ms = parseHttpDate(expires); if (isNaN(ms)) expInvalid = true; else expSecs = Math.max(0, Math.round((ms - ref) / 1000)); if (expInvalid) expSecs = 0; }
    if (noStore) browser = 0;
    else if (noCache) browser = 0;
    else if (num(has['max-age']) != null) browser = num(has['max-age']);
    else if (expires) browser = expSecs;
    if (noStore || privateFull || noCache) shared = 0;
    else if (num(has['s-maxage']) != null) shared = num(has['s-maxage']);
    else if (num(has['max-age']) != null) shared = num(has['max-age']);
    else if (expires) shared = expSecs;
    var surrogate = num(sc.has['max-age']);

    var hasAnyLifetime = browser != null || shared != null || surrogate != null || Object.keys(has).length > 0;
    var status = r.status;
    if (!Object.keys(has).length && !expires && !Object.keys(sc.has).length) {
      findings.push({ level: 'warn', text: 'No Cache-Control, Expires or Surrogate-Control header.', detail: 'Caches may apply heuristic freshness' + (validators.lastModified ? ' (RFC 9111 suggests about 10% of the time since Last-Modified)' : '') + ', which is hard to predict. Set an explicit policy.' });
    }
    cc.invalid.forEach(function (x) { findings.push({ level: 'error', text: 'Invalid Cache-Control value: ' + x + '.', detail: 'Delta-seconds must be a non-negative integer. Caches may ignore the directive.' }); });
    if (expInvalid) findings.push(/^\s*(0|-1)\s*$/.test(expires)
      ? { level: 'info', text: 'Expires: ' + expires.trim() + ' is not an HTTP date, but caches treat an invalid Expires as already expired, which is the usual intent.', detail: 'Prefer Cache-Control: no-store or no-cache, which say it explicitly.' }
      : { level: 'warn', text: 'Expires is not a valid HTTP date: "' + expires + '".', detail: 'RFC 9111 says an invalid Expires value is treated as already expired. Use a date such as Wed, 21 Oct 2026 07:28:00 GMT.' });
    if (noStore) findings.push({ level: 'info', text: 'no-store: neither browsers nor CDNs should store this response.', detail: 'Right for personal or sensitive pages. Wrong for public pages, because every visit goes to the origin.' });
    if (privateFull) findings.push({ level: 'info', text: 'private: shared caches such as a CDN must not store it; the browser may.' });
    if (noCache && !noStore) findings.push({ level: 'info', text: 'no-cache: it can be stored, but must be revalidated with the origin before each reuse.', detail: validators.etag || validators.lastModified ? 'Validators are present, so revalidation can return a cheap 304.' : 'No ETag or Last-Modified is present, so revalidation cannot be conditional and always costs a full response.' });
    if (has['public'] && privateFull) findings.push({ level: 'warn', text: 'Both public and private are set.', detail: 'They contradict each other. Pick one.' });
    if (num(has['s-maxage']) != null && privateFull) findings.push({ level: 'warn', text: 's-maxage with private: the CDN will not store the response, so s-maxage has no effect.' });
    if (has['max-age'] != null && expires) findings.push({ level: 'info', text: 'Both max-age and Expires are set. max-age wins; Expires is redundant.' });
    if (!('cache-control' in r.map) && first(r, 'pragma') && /no-cache/i.test(first(r, 'pragma'))) findings.push({ level: 'info', text: 'Only the legacy Pragma: no-cache is present.', detail: 'Pragma is not a reliable response header; use Cache-Control.' });
    if (browser > 0 && !validators.etag && !validators.lastModified && !noStore) findings.push({ level: 'info', text: 'No ETag or Last-Modified.', detail: 'When the response expires, caches cannot revalidate cheaply and must fetch the full response.' });
    if (shared != null && shared > 0 && hasCookie && !privateFull && !noStore) findings.push({ level: 'error', text: 'A cacheable response sets a cookie (Set-Cookie).', detail: 'Many CDNs bypass the cache or strip the cookie, and some configurations can serve one user\'s cookie to others. Cookies belong on uncacheable responses, or must be removed before caching.' });
    if (vary.indexOf('*') > -1) findings.push({ level: 'error', text: 'Vary: * makes every response uncacheable by shared caches.' });
    if (vary.indexOf('cookie') > -1) findings.push({ level: 'warn', text: 'Vary: Cookie fragments the cache.', detail: 'Each distinct cookie string becomes its own cache entry, which usually means a near-zero hit ratio for HTML. Prefer a CDN rule that varies on one specific cookie, or no vary at all for public pages.' });
    if (vary.indexOf('user-agent') > -1) findings.push({ level: 'warn', text: 'Vary: User-Agent fragments the cache.', detail: 'There are thousands of User-Agent strings. Vary on a normalised device class instead.' });
    if (vary.length > 3) findings.push({ level: 'info', text: 'Vary lists ' + vary.length + ' headers (' + vary.join(', ') + '). Each one multiplies the number of cache entries.' });
    if (status >= 500 && shared != null && shared > 0) findings.push({ level: 'warn', text: 'A ' + status + ' error response is marked cacheable for ' + fmtDur(shared) + '.', detail: 'Caching an error can keep serving it after the origin recovers. Use a short lifetime or no-store.' });
    if (status && status !== 200 && !CACHEABLE_STATUS[status] && shared != null && shared > 0 && /public|s-maxage/.test((get(r, 'cache-control').join(',')))) findings.push({ level: 'info', text: 'Status ' + status + ' is not cacheable by default; the explicit lifetime is what lets it be cached.' });
    if (surrogate != null) findings.push({ level: 'info', text: 'Surrogate-Control sets a CDN-only lifetime of ' + fmtDur(surrogate) + '.', detail: 'CDNs that support it use it instead of Cache-Control and normally strip it before the response reaches the browser. Seeing it here suggests you are looking at an origin response, or a CDN that passes it through.' });
    if (age != null && age > 0 && shared != null && shared > 0 && age >= shared) findings.push({ level: 'info', text: 'Age (' + age + ' s) is at or past the shared lifetime (' + shared + ' s): the next request should revalidate or refetch.' });
    if (has['immutable'] && (browser == null || browser < 86400)) findings.push({ level: 'info', text: 'immutable with a short max-age has little effect.', detail: 'Use it on fingerprinted assets with a long max-age, for example max-age=31536000, immutable.' });
    if (browser != null && browser >= 31536000 && !has['immutable'] && /text\/html/i.test(first(r, 'content-type') || '')) findings.push({ level: 'warn', text: 'An HTML page is cacheable in browsers for a year or more.', detail: 'HTML references other files, so a long browser lifetime means visitors can see old pages after you publish. Keep HTML short and give versioned assets the long lifetime.' });

    var cs = cacheStatus(r), cdns = CDN_SIGNS.filter(function (c) { return c.test(r); }).map(function (c) { return { name: c.name, note: c.note || '' }; });
    var parts = [];
    if (browser == null) parts.push('Browsers have no explicit lifetime for this response.');
    else if (browser === 0) parts.push('Browsers must revalidate or refetch it every time.');
    else parts.push('Browsers can reuse it for ' + fmtDur(browser) + '.');
    if (surrogate != null) parts.push('A CDN that honours Surrogate-Control can keep it for ' + fmtDur(surrogate) + '.');
    else if (shared == null) parts.push('Shared caches have no explicit lifetime.');
    else if (shared === 0) parts.push('Shared caches such as a CDN will not serve it without checking the origin.');
    else parts.push('A shared cache such as a CDN can keep it for ' + fmtDur(shared) + '.');
    if (age != null) parts.push('It was ' + fmtDur(age) + ' old when served' + (age > 0 ? ', so it came from a cache.' : '.'));
    return { browser: browser, shared: shared, surrogate: surrogate, age: age, vary: vary, validators: validators, directives: has, cacheStatus: cs, cdns: cdns, findings: findings, summary: parts.join(' '), hasAnyLifetime: hasAnyLifetime, hasCookie: hasCookie };
  }

  /* ---------- Content-Security-Policy ---------- */
  var CSP_DIRECTIVES = ['default-src', 'script-src', 'script-src-elem', 'script-src-attr', 'style-src', 'style-src-elem', 'style-src-attr', 'img-src', 'font-src', 'connect-src', 'media-src', 'object-src', 'frame-src', 'child-src', 'worker-src', 'manifest-src', 'prefetch-src', 'fenced-frame-src', 'base-uri', 'form-action', 'frame-ancestors', 'sandbox', 'report-uri', 'report-to', 'upgrade-insecure-requests', 'block-all-mixed-content', 'require-trusted-types-for', 'trusted-types'];
  function parseCsp(policy) {
    var dirs = {}, dups = [], order = [];
    policy.split(';').forEach(function (part) {
      var t = part.trim().split(/\s+/).filter(Boolean);
      if (!t.length) return;
      var name = t[0].toLowerCase();
      if (name in dirs) { if (dups.indexOf(name) < 0) dups.push(name); return; }
      dirs[name] = t.slice(1); order.push(name);
    });
    return { dirs: dirs, dups: dups, order: order };
  }
  var CSP_MAX_POLICIES = 50, CSP_MAX_CHARS = 200000;
  function analyseCsp(values) {
    var all = splitList([].concat(values || []).map(function (v) { return String(v).slice(0, CSP_MAX_CHARS); })), issues = [], best = null, ok = {};
    var capped = all.length > CSP_MAX_POLICIES, policies = capped ? all.slice(0, CSP_MAX_POLICIES) : all;
    policies.forEach(function (p, idx) {
      var tag = policies.length > 1 ? 'Policy ' + (idx + 1) + ': ' : '';
      var cp = parseCsp(p), d = cp.dirs, local = [];
      cp.order.forEach(function (n) { if (CSP_DIRECTIVES.indexOf(n) < 0) local.push({ level: 'warn', text: tag + 'Unknown or obsolete directive "' + n + '".', detail: 'Browsers ignore directives they do not know. Check the spelling.' }); });
      cp.dups.forEach(function (n) { local.push({ level: 'info', text: tag + 'Directive "' + n + '" appears more than once; browsers use the first and ignore the rest.' }); });
      var scriptSrc = d['script-src'] || d['default-src'], scriptName = d['script-src'] ? 'script-src' : 'default-src';
      var lower = (scriptSrc || []).map(function (s) { return s.toLowerCase(); });
      var strong = false;
      if (!scriptSrc) local.push({ level: 'error', text: tag + 'No script-src or default-src: scripts are not restricted.' });
      else {
        var hasNonce = lower.some(function (s) { return /^'(nonce-|sha(256|384|512)-)/.test(s); });
        var dyn = lower.indexOf("'strict-dynamic'") > -1;
        if (lower.indexOf("'unsafe-inline'") > -1) {
          if (hasNonce || dyn) local.push({ level: 'info', text: tag + scriptName + ' has \'unsafe-inline\', but a nonce, hash or \'strict-dynamic\' is present, so modern browsers ignore \'unsafe-inline\'.', detail: 'It is a fallback for old browsers. That is fine.' });
          else local.push({ level: 'error', text: tag + scriptName + ' allows \'unsafe-inline\'.', detail: 'Any injected inline script runs, which removes most of the protection against XSS. Use nonces or hashes.' });
        }
        if (lower.indexOf("'unsafe-eval'") > -1) local.push({ level: 'warn', text: tag + scriptName + ' allows \'unsafe-eval\'.', detail: 'The eval function and similar APIs can run injected strings as code.' });
        if (lower.indexOf("'unsafe-hashes'") > -1) local.push({ level: 'warn', text: tag + scriptName + ' allows \'unsafe-hashes\', which permits hashed inline event handlers.' });
        if (lower.indexOf('*') > -1) local.push({ level: 'error', text: tag + scriptName + ' allows any host (*).', detail: 'A script from any origin can run.' });
        ['https:', 'http:', 'data:'].forEach(function (sch) { if (lower.indexOf(sch) > -1) local.push({ level: 'error', text: tag + scriptName + ' allows every ' + sch + ' source.', detail: 'A scheme-only source lets any host on that scheme supply scripts.' }); });
        if (lower.indexOf('blob:') > -1) local.push({ level: 'warn', text: tag + scriptName + ' allows blob: URLs.' });
        var wild = lower.filter(function (s) { return /^(https?:\/\/)?\*\.[^/]+/.test(s); });
        if (wild.length) local.push({ level: 'warn', text: tag + scriptName + ' uses wildcard hosts (' + wild.slice(0, 3).join(', ') + '). Any subdomain can supply scripts.' });
        strong = lower.indexOf('*') < 0 && ['https:', 'http:', 'data:'].every(function (s) { return lower.indexOf(s) < 0; }) && (lower.indexOf("'unsafe-inline'") < 0 || hasNonce || dyn);
        if (strong) ok.script = true;
      }
      var obj = d['object-src'] || d['default-src'];
      if (!obj) local.push({ level: 'warn', text: tag + 'No object-src (and no default-src): plugins and <object> content are unrestricted.', detail: 'Add object-src \'none\'.' });
      else if (obj.map(function (s) { return s.toLowerCase(); }).some(function (s) { return s === '*' || s === 'https:' || s === 'http:'; })) local.push({ level: 'warn', text: tag + 'object-src allows broad sources. Use \'none\'.' });
      if (!d['base-uri']) local.push({ level: 'warn', text: tag + 'No base-uri.', detail: 'base-uri does not fall back to default-src. Without it an injected <base> tag can redirect relative URLs. Add base-uri \'self\' (or \'none\').' });
      if (!d['form-action']) local.push({ level: 'info', text: tag + 'No form-action. It does not fall back to default-src, so forms can post anywhere.' });
      if (d['frame-ancestors']) ok.frameAncestors = d['frame-ancestors'].join(' ');
      if (d['upgrade-insecure-requests']) ok.upgrade = true;
      if (d['trusted-types'] || d['require-trusted-types-for']) local.push({ level: 'ok', text: tag + 'Trusted Types are configured.' });
      var errors = local.filter(function (x) { return x.level === 'error'; }).length, warns = local.filter(function (x) { return x.level === 'warn'; }).length;
      var sc = (errors ? 0 : warns ? 1 : 2);
      if (!best || sc > best.score) best = { score: sc, errors: errors, warns: warns };
      Array.prototype.push.apply(issues, local);
    });
    if (capped) issues.push({ level: 'info', text: 'The header lists ' + all.length + ' policies. Only the first ' + CSP_MAX_POLICIES + ' were analysed.' });
    return { policies: policies.length, total: all.length, capped: capped, issues: issues, best: best, strongScripts: !!ok.script, frameAncestors: ok.frameAncestors || null, upgrade: !!ok.upgrade };
  }

  /* ---------- cookies ---------- */
  function parseCookie(line) {
    var parts = line.split(';'), nv = parts.shift(), eq = nv.indexOf('=');
    var c = { name: (eq > -1 ? nv.slice(0, eq) : nv).trim(), value: eq > -1 ? nv.slice(eq + 1).trim() : '', attrs: {}, raw: line };
    parts.forEach(function (p) {
      var i = p.indexOf('='), k = (i > -1 ? p.slice(0, i) : p).trim().toLowerCase(), v = i > -1 ? p.slice(i + 1).trim() : true;
      if (k && !(k in c.attrs)) c.attrs[k] = v;
    });
    return c;
  }
  var SESSION_LIKE = /(sess|sid\b|auth|token|jwt|login|csrf|xsrf|remember)/i;
  function analyseCookies(r, https) {
    return get(r, 'set-cookie').map(function (line) {
      var c = parseCookie(line), a = c.attrs, issues = [], sensitive = SESSION_LIKE.test(c.name);
      var secure = 'secure' in a, httpOnly = 'httponly' in a, ss = typeof a.samesite === 'string' ? a.samesite.toLowerCase() : null;
      if (!c.name) issues.push({ level: 'error', text: 'Cookie has no name.' });
      if (https && !secure) issues.push({ level: sensitive ? 'error' : 'warn', text: 'Missing Secure.', detail: 'Without Secure the cookie can be sent over plain HTTP.' });
      if (!httpOnly) issues.push({ level: sensitive ? 'error' : 'info', text: 'Missing HttpOnly.', detail: sensitive ? 'Looks like a session or token cookie, so script access makes XSS far more damaging.' : 'Fine if front-end script must read it; otherwise add HttpOnly.' });
      if (ss === null) issues.push({ level: 'info', text: 'No SameSite attribute.', detail: 'Modern browsers treat this as Lax, but set it explicitly.' });
      else if (ss === 'none' && !secure) issues.push({ level: 'error', text: 'SameSite=None without Secure.', detail: 'Browsers reject the cookie.' });
      else if (['lax', 'strict', 'none'].indexOf(ss) < 0) issues.push({ level: 'warn', text: 'Unknown SameSite value "' + a.samesite + '".' });
      if (/^__Host-/i.test(c.name) && !(secure && a.path === '/' && !('domain' in a))) issues.push({ level: 'error', text: '__Host- prefix needs Secure, Path=/ and no Domain.' });
      else if (/^__Secure-/i.test(c.name) && !secure) issues.push({ level: 'error', text: '__Secure- prefix needs Secure.' });
      var ma = num(a['max-age']);
      if (ma != null && ma > 400 * 86400) issues.push({ level: 'info', text: 'Lifetime is over 400 days. Chrome caps cookie lifetimes at 400 days.' });
      var level = issues.some(function (x) { return x.level === 'error'; }) ? 'error' : issues.some(function (x) { return x.level === 'warn'; }) ? 'warn' : 'ok';
      return { name: c.name, sensitive: sensitive, attrs: a, issues: issues, level: level };
    });
  }

  /* ---------- security headers ---------- */
  var WEIGHTS = { csp: 25, hsts: 15, clickjack: 15, nosniff: 10, referrer: 10, cookies: 10, perms: 5, xxss: 5, leak: 5 };
  function parseHsts(v) {
    var o = { maxAge: null, sub: false, preload: false };
    splitListSemi(v).forEach(function (p) {
      var l = p.toLowerCase();
      if (/^max-age\s*=/.test(l)) o.maxAge = num(l.split('=')[1].trim().replace(/^"|"$/g, ''));
      else if (l === 'includesubdomains') o.sub = true;
      else if (l === 'preload') o.preload = true;
    });
    return o;
  }
  function splitListSemi(v) { return String(v || '').split(';').map(function (s) { return s.trim(); }).filter(Boolean); }
  var C = function (id, title, status, summary, detail, fix) { return { id: id, title: title, weight: WEIGHTS[id] || 0, status: status, summary: summary, detail: detail || '', fix: fix || null }; };

  function analyseSecurity(r, opts) {
    opts = opts || {};
    var https = opts.https !== false, ct = (first(r, 'content-type') || '').toLowerCase();
    var isHtml = /text\/html|application\/xhtml/.test(ct) || (!ct && r.status === 200);
    var isRedirect = r.status >= 300 && r.status < 400;
    var checks = [], csp = null;

    // HSTS
    var hv = first(r, 'strict-transport-security');
    if (!https) checks.push(C('hsts', 'Strict-Transport-Security', 'na', 'Not applicable over plain HTTP.', 'Browsers ignore HSTS sent over HTTP. Check the HTTPS response.'));
    else if (!hv) checks.push(C('hsts', 'Strict-Transport-Security', 'fail', 'Missing.', 'Without HSTS, a first plain-HTTP visit can be intercepted before the redirect to HTTPS.', { header: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains', why: 'Tells browsers to use HTTPS for a year. Add includeSubDomains only when every subdomain serves HTTPS. Read the preload requirements before adding preload.' }));
    else {
      var h = parseHsts(hv);
      if (h.maxAge == null) checks.push(C('hsts', 'Strict-Transport-Security', 'fail', 'No valid max-age.', hv, { header: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains', why: 'max-age is required.' }));
      else if (h.maxAge === 0) checks.push(C('hsts', 'Strict-Transport-Security', 'fail', 'max-age=0 turns HSTS off.', hv));
      else if (h.maxAge < 15552000) checks.push(C('hsts', 'Strict-Transport-Security', 'warn', 'max-age is ' + fmtDur(h.maxAge) + ', which is short.', 'Use at least six months, and one year (31536000) if you plan to preload.', { header: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains', why: 'A year is the usual target.' }));
      else if (h.preload && (h.maxAge < 31536000 || !h.sub)) checks.push(C('hsts', 'Strict-Transport-Security', 'warn', 'preload is set but the preload requirements are not met.', 'The preload list needs max-age of at least 31536000 and includeSubDomains.'));
      else checks.push(C('hsts', 'Strict-Transport-Security', 'pass', 'Set: ' + hv, h.sub ? '' : 'includeSubDomains is not set. Add it once every subdomain serves HTTPS.'));
    }

    // CSP
    var cspVals = get(r, 'content-security-policy'), cspRO = get(r, 'content-security-policy-report-only');
    if (!isHtml) checks.push(C('csp', 'Content-Security-Policy', 'na', 'Not assessed: the response is not an HTML document.', 'CSP matters on documents. Check the HTML response.'));
    else if (!cspVals.length) {
      checks.push(C('csp', 'Content-Security-Policy', cspRO.length ? 'warn' : 'fail', cspRO.length ? 'Only Content-Security-Policy-Report-Only is set, which reports but does not block.' : 'Missing.', 'CSP limits where scripts and other resources can load from, which is the main defence in depth against XSS.',
        { header: 'Content-Security-Policy-Report-Only', value: "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'", why: 'A starting point to run in report-only mode. Collect violation reports, add the origins and nonces your site really needs, then switch to Content-Security-Policy.' }));
    } else {
      csp = analyseCsp(cspVals);
      var st = csp.best.errors ? 'fail' : csp.best.warns ? 'warn' : 'pass';
      checks.push(C('csp', 'Content-Security-Policy', st, st === 'pass' ? 'Set, with no major weaknesses found.' : (csp.best.errors ? csp.best.errors + ' serious weakness(es)' : csp.best.warns + ' weakness(es)') + ' found.', csp.issues.filter(function (x) { return x.level === 'error' || x.level === 'warn'; }).map(function (x) { return x.text; }).join(' ')));
    }

    // Clickjacking
    var xfo = first(r, 'x-frame-options'), fa = csp ? csp.frameAncestors : null;
    if (!isHtml) checks.push(C('clickjack', 'Framing protection', 'na', 'Not assessed: the response is not an HTML document.'));
    else if (fa) checks.push(C('clickjack', 'Framing protection', fa.trim() === '*' ? 'fail' : 'pass', fa.trim() === '*' ? 'frame-ancestors * lets any site frame this page.' : 'CSP frame-ancestors ' + fa + '.', xfo ? '' : 'frame-ancestors supersedes X-Frame-Options in current browsers.'));
    else if (xfo) {
      var xv = xfo.trim().toUpperCase();
      checks.push(C('clickjack', 'Framing protection', xv === 'DENY' || xv === 'SAMEORIGIN' ? 'pass' : 'warn', 'X-Frame-Options: ' + xfo, xv === 'DENY' || xv === 'SAMEORIGIN' ? 'Consider adding CSP frame-ancestors, which is the modern equivalent.' : 'Only DENY and SAMEORIGIN are valid; ALLOW-FROM is obsolete and ignored.', xv === 'DENY' || xv === 'SAMEORIGIN' ? null : { header: 'X-Frame-Options', value: 'SAMEORIGIN', why: 'Valid values are DENY and SAMEORIGIN.' }));
    } else checks.push(C('clickjack', 'Framing protection', 'fail', 'No X-Frame-Options and no CSP frame-ancestors.', 'Another site can frame this page and trick users into clicking (clickjacking).', { header: 'X-Frame-Options', value: 'SAMEORIGIN', why: 'The simplest fix. Prefer CSP frame-ancestors \'self\' when you add a CSP.' }));

    // nosniff
    var xc = first(r, 'x-content-type-options');
    if (!xc) checks.push(C('nosniff', 'X-Content-Type-Options', 'fail', 'Missing.', 'Without nosniff, browsers may guess a different content type, which can turn an uploaded file into executable script.', { header: 'X-Content-Type-Options', value: 'nosniff', why: 'The only valid value.' }));
    else if (xc.trim().toLowerCase() !== 'nosniff') checks.push(C('nosniff', 'X-Content-Type-Options', 'warn', 'Unexpected value: ' + xc, 'The only valid value is nosniff.', { header: 'X-Content-Type-Options', value: 'nosniff', why: 'The only valid value.' }));
    else checks.push(C('nosniff', 'X-Content-Type-Options', 'pass', 'nosniff.'));

    // Referrer-Policy
    var rp = first(r, 'referrer-policy');
    if (!rp) checks.push(C('referrer', 'Referrer-Policy', 'warn', 'Not set.', 'Modern browsers default to strict-origin-when-cross-origin, but setting it explicitly protects older ones and documents intent.', { header: 'Referrer-Policy', value: 'strict-origin-when-cross-origin', why: 'A good default that keeps full URLs from leaking to other sites.' }));
    else {
      var last = splitList(rp).pop().toLowerCase();
      if (/^(no-referrer|same-origin|strict-origin|strict-origin-when-cross-origin)$/.test(last)) checks.push(C('referrer', 'Referrer-Policy', 'pass', rp));
      else if (last === 'unsafe-url') checks.push(C('referrer', 'Referrer-Policy', 'fail', 'unsafe-url sends the full URL to every site.', 'Query strings with tokens or personal data can leak.', { header: 'Referrer-Policy', value: 'strict-origin-when-cross-origin', why: 'Sends only the origin to other sites, and nothing on downgrade.' }));
      else if (/^(origin|origin-when-cross-origin|no-referrer-when-downgrade)$/.test(last)) checks.push(C('referrer', 'Referrer-Policy', 'warn', rp + ' is weaker than recommended.', 'no-referrer-when-downgrade sends full URLs to other HTTPS sites.', { header: 'Referrer-Policy', value: 'strict-origin-when-cross-origin', why: 'The usual recommendation.' }));
      else checks.push(C('referrer', 'Referrer-Policy', 'warn', 'Unrecognised value: ' + rp, 'Browsers ignore unknown values and use their default.'));
    }

    // Permissions-Policy
    var pp = first(r, 'permissions-policy');
    if (!isHtml) checks.push(C('perms', 'Permissions-Policy', 'na', 'Not assessed: the response is not an HTML document.'));
    else if (!pp) checks.push(C('perms', 'Permissions-Policy', 'warn', 'Not set.', first(r, 'feature-policy') ? 'Feature-Policy is the old name and is superseded by Permissions-Policy.' : 'Disable powerful features you do not use, such as camera, microphone and geolocation.', { header: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()', why: 'Disable features the site does not use. Adjust the list to your pages and embedded content.' }));
    else {
      var wide = splitList(pp).filter(function (x) { return /^(camera|microphone|geolocation|payment|usb|display-capture)\s*=\s*\*$/i.test(x); });
      checks.push(C('perms', 'Permissions-Policy', wide.length ? 'warn' : 'pass', wide.length ? 'Allows ' + wide.map(function (x) { return x.split('=')[0]; }).join(', ') + ' for every origin.' : 'Set.', pp));
    }

    // X-XSS-Protection
    var xx = first(r, 'x-xss-protection');
    if (xx == null) checks.push(C('xxss', 'X-XSS-Protection', 'pass', 'Not set, which is correct.', 'The header is deprecated; a strong CSP replaces it.'));
    else if (xx.trim() === '0') checks.push(C('xxss', 'X-XSS-Protection', 'pass', 'Set to 0, which disables the legacy filter.'));
    else checks.push(C('xxss', 'X-XSS-Protection', 'warn', 'Set to "' + xx + '".', 'MDN: the header is deprecated, and in some cases the old XSS filter can itself create vulnerabilities. Remove it, or set it to 0.', { header: 'X-XSS-Protection', value: null, why: 'Remove the header (or set it to 0).' }));

    // Information disclosure
    var leaks = [];
    var sv = first(r, 'server');
    if (sv && /\d+\.\d+|\/\d/.test(sv)) leaks.push('Server: ' + sv);
    ['x-powered-by', 'x-aspnet-version', 'x-aspnetmvc-version', 'x-generator'].forEach(function (n) { if (first(r, n)) leaks.push(n + ': ' + first(r, n)); });
    checks.push(leaks.length ? C('leak', 'Technology disclosure', 'warn', leaks.length + ' header(s) reveal product or version details.', leaks.join('; ') + '. This helps attackers choose known exploits. Remove them or strip the version.', { remove: ['x-powered-by', 'x-aspnet-version', 'x-aspnetmvc-version', 'x-generator'].filter(function (n) { return first(r, n); }), why: 'Remove headers that name your stack. A Server header without a version number is acceptable.' }) : C('leak', 'Technology disclosure', 'pass', 'No version-revealing headers found.'));

    // Cookies
    var cookies = analyseCookies(r, https);
    if (!cookies.length) checks.push(C('cookies', 'Cookies (Set-Cookie)', 'na', 'No cookies set on this response.'));
    else {
      var worst = cookies.some(function (c) { return c.level === 'error'; }) ? 'fail' : cookies.some(function (c) { return c.level === 'warn'; }) ? 'warn' : 'pass';
      checks.push(C('cookies', 'Cookies (Set-Cookie)', worst, cookies.length + ' cookie(s): ' + (worst === 'pass' ? 'no problems found.' : cookies.filter(function (c) { return c.level !== 'ok'; }).map(function (c) { return c.name; }).join(', ') + ' need attention.')));
    }

    // CORS (informational)
    var acao = first(r, 'access-control-allow-origin'), acac = first(r, 'access-control-allow-credentials');
    var cors = [];
    if (acao != null) {
      if (acao.trim() === '*' && /^true$/i.test((acac || '').trim())) cors.push({ level: 'error', text: 'Access-Control-Allow-Origin: * together with Allow-Credentials: true is invalid, and signals that origins may be reflected without checks.' });
      if (acao.trim().toLowerCase() === 'null') cors.push({ level: 'error', text: 'Access-Control-Allow-Origin: null trusts sandboxed and file-origin pages.', detail: 'Never allow the null origin.' });
      if (acao.trim() !== '*' && acao.trim().toLowerCase() !== 'null' && get(r, 'vary').join(',').toLowerCase().indexOf('origin') < 0) cors.push({ level: 'warn', text: 'A specific Access-Control-Allow-Origin without Vary: Origin.', detail: 'A shared cache can store the response for one origin and serve it to another. Add Vary: Origin.' });
      if (!cors.length) cors.push({ level: 'info', text: 'CORS: ' + acao + (acac ? ' (credentials: ' + acac + ')' : '') + '.' });
    }

    return { checks: checks, csp: csp, cookies: cookies, cors: cors, isHtml: isHtml, isRedirect: isRedirect, https: https };
  }

  function grade(checks) {
    var total = 0, got = 0, val = { pass: 1, warn: 0.5, fail: 0 };
    checks.forEach(function (c) { if (c.status in val && c.weight) { total += c.weight; got += c.weight * val[c.status]; } });
    var pct = total ? Math.round(100 * got / total) : null;
    var letter = pct == null ? '-' : pct >= 90 ? 'A' : pct >= 80 ? 'B' : pct >= 65 ? 'C' : pct >= 50 ? 'D' : 'F';
    return { pct: pct, letter: letter };
  }

  /* ---------- redirect chain ---------- */
  function analyseChain(responses) {
    var hops = responses.map(function (r, i) {
      var loc = first(r, 'location') || '';
      return { n: i + 1, status: r.status, location: loc, https: /^https:/i.test(loc) };
    });
    var findings = [], redirects = hops.filter(function (h) { return h.status >= 300 && h.status < 400; });
    if (redirects.length > 2) findings.push({ level: 'warn', text: redirects.length + ' redirects before the final response.', detail: 'Each hop adds a round trip. Aim for one redirect at most.' });
    var seen = {};
    redirects.forEach(function (h) { if (h.location) { if (seen[h.location]) findings.push({ level: 'error', text: 'Possible redirect loop: ' + h.location + ' appears more than once.' }); seen[h.location] = true; } });
    redirects.forEach(function (h) {
      if (h.status === 302 || h.status === 307) findings.push({ level: 'info', text: 'Hop ' + h.n + ' is a ' + h.status + ' (temporary) redirect.', detail: 'Search engines do not treat it as a permanent move. Use 301 or 308 for permanent changes.' });
      if (!h.location) findings.push({ level: 'warn', text: 'Hop ' + h.n + ' is a ' + h.status + ' without a Location header.' });
    });
    var last = responses[responses.length - 1];
    if (last && last.status >= 300 && last.status < 400) findings.push({ level: 'warn', text: 'The final response in the paste is still a redirect (' + last.status + ').', detail: 'Paste the headers of the last URL too (curl -sIL follows redirects).' });
    return { hops: hops, findings: findings };
  }

  /* ---------- fixes ---------- */
  function collectFixes(sec) {
    var set = [], remove = [];
    sec.checks.forEach(function (c) {
      if (!c.fix) return;
      if (c.fix.remove) c.fix.remove.forEach(function (n) { if (remove.indexOf(n) < 0) remove.push(n); });
      else if (c.fix.value == null) { if (remove.indexOf(c.fix.header.toLowerCase()) < 0) remove.push(c.fix.header.toLowerCase()); }
      else set.push(c.fix);
    });
    return { set: set, remove: remove };
  }
  var yq = function (s) { return JSON.stringify(String(s)); };
  function fixesToCdnYaml(f) {
    if (!f.set.length && !f.remove.length) return '';
    var o = ['kind: "CDN"', 'version: "1"', 'data:', '  responseTransformations:', '    rules:', '      - name: response-header-hygiene', '        when: { reqProperty: tier, equals: publish }', '        actions:'];
    f.set.forEach(function (x) { o.push('          - type: set', '            respHeader: ' + x.header.toLowerCase(), '            value: ' + yq(x.value)); });
    f.remove.forEach(function (n) { o.push('          - type: unset', '            respHeader: ' + n); });
    return o.join('\n') + '\n';
  }
  function fixesToApache(f) {
    if (!f.set.length && !f.remove.length) return '';
    var o = ['<IfModule mod_headers.c>'];
    f.set.forEach(function (x) { o.push('  Header always set ' + x.header + ' "' + String(x.value).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'); });
    f.remove.forEach(function (n) { o.push('  Header always unset ' + n); });
    o.push('</IfModule>');
    return o.join('\n') + '\n';
  }

  function inspect(text, opts) {
    var parsed = parseInput(text);
    var out = { parsed: parsed, chain: parsed.responses.length ? analyseChain(parsed.responses) : null };
    out.analyse = function (r) {
      var https = opts && opts.url ? !/^http:/i.test(opts.url) : true;
      var sec = analyseSecurity(r, { https: https }), cache = analyseCache(r);
      return { response: r, cache: cache, security: sec, grade: grade(sec.checks), fixes: collectFixes(sec) };
    };
    return out;
  }

  var api = { parseInput: parseInput, parseDirectives: parseDirectives, analyseCache: analyseCache, analyseCsp: analyseCsp, parseCsp: parseCsp, analyseCookies: analyseCookies, analyseSecurity: analyseSecurity, grade: grade, analyseChain: analyseChain, collectFixes: collectFixes, fixesToCdnYaml: fixesToCdnYaml, fixesToApache: fixesToApache, inspect: inspect, fmtDur: fmtDur, splitList: splitList };
  root.KJHeaderInspector = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;

  /* ---------- UI ---------- */
  var SAMPLE = [
    'HTTP/1.1 301 Moved Permanently',
    'Location: https://www.example.com/',
    'Server: Apache/2.4.58 (Unix)',
    '',
    'HTTP/2 200',
    'content-type: text/html;charset=utf-8',
    'cache-control: public, max-age=300, s-maxage=3600',
    'age: 1250',
    'etag: "5f3a-1a2b3c"',
    'vary: Accept-Encoding, Cookie',
    'x-cache: HIT, HIT',
    'x-served-by: cache-bom4730-BOM',
    'set-cookie: JSESSIONID=0a1b2c3d; Path=/',
    'set-cookie: consent=1; Max-Age=31536000; Path=/; Secure; SameSite=Lax',
    "content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline' https:; img-src *",
    'x-content-type-options: nosniff',
    'x-xss-protection: 1; mode=block',
    'x-powered-by: Express',
    'server: Apache/2.4.58 (Unix)'
  ].join('\n');

  function init() {
    var form = document.getElementById('hiForm'); if (!form) return;
    var out = document.getElementById('hiOut'), h = root.KJTools.h;
    document.getElementById('hiSample').addEventListener('click', function () { form.elements.hiInput.value = SAMPLE; form.elements.hiUrl.value = 'https://www.example.com/'; run(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); run(); });
    var lvl = { pass: 'ok', warn: 'warn', fail: 'error', na: 'info', info: 'info' };
    var label = { pass: 'Pass', warn: 'Check', fail: 'Fix', na: 'N/A', info: 'Note' };

    function table(head, rows) {
      return h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' },
        h('thead', null, h('tr', null, head.map(function (t) { return h('th', { scope: 'col', text: t }); }))),
        h('tbody', null, rows)));
    }
    function run() {
      out.textContent = ''; out.hidden = false;
      var text = form.elements.hiInput.value;
      if (!text.trim()) { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'Paste some response headers first, for example the output of curl -I https://example.com/.' })); return; }
      var res = inspect(text, { url: form.elements.hiUrl.value.trim() }), p = res.parsed;
      if (!p.responses.length || !p.responses.some(function (r) { return r.headers.length; })) { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'No HTTP headers found. Each line should look like "name: value", optionally after a status line such as HTTP/2 200.' })); return; }
      var notes = [];
      if (p.truncated) notes.push({ level: 'warn', text: 'The input was longer than 300,000 characters, so only the start was read.' });
      if (p.ignored) notes.push({ level: 'info', text: p.ignored + ' line(s) were not headers and were ignored (request lines, curl progress, body).' });
      if (notes.length) out.appendChild(KJA.findings(notes));

      var responses = p.responses.filter(function (r) { return r.headers.length; });
      var defaultIdx = responses.length - 1;
      var pick = h('select', { id: 'hiPick', 'aria-label': 'Response to analyse' }, responses.map(function (r, i) { return h('option', { value: String(i), text: 'Response ' + (i + 1) + (r.status ? ' (' + r.status + ')' : '') + (i === responses.length - 1 ? ' - last' : '') }); }));
      pick.value = String(defaultIdx);
      var detail = h('div', { id: 'hiDetail', 'aria-live': 'polite' });
      if (responses.length > 1) {
        var chain = analyseChain(responses);
        out.appendChild(h('h3', { text: 'Redirect chain' }));
        out.appendChild(table(['Hop', 'Status', 'Location'], chain.hops.map(function (x) { return h('tr', null, h('th', { scope: 'row', text: String(x.n) }), h('td', { text: x.status == null ? '-' : String(x.status) }), h('td', null, h('code', { text: x.location || '(final response)' }))); })));
        if (chain.findings.length) out.appendChild(KJA.findings(chain.findings));
        out.appendChild(h('div', { class: 'pc-field', style: 'margin-top:1rem' }, h('label', { for: 'hiPick' }, h('span', { text: 'Response to analyse' })), pick));
      }
      out.appendChild(detail);
      pick.addEventListener('change', function () { show(responses[+pick.value]); });
      show(responses[defaultIdx]);

      function show(r) {
        detail.textContent = '';
        var a = res.analyse(r), sec = a.security, cache = a.cache;
        var gradeTone = a.grade.letter === 'A' || a.grade.letter === 'B' ? 'good' : a.grade.letter === 'C' ? 'mid' : 'bad';
        detail.appendChild(h('div', { class: 'me-tiles' },
          KJA.stat('Status', r.status || 'unknown'),
          KJA.stat('Header hygiene grade', a.grade.letter + (a.grade.pct != null ? ' (' + a.grade.pct + '%)' : ''), gradeTone),
          KJA.stat('Browser reuse', cache.browser == null ? 'unspecified' : cache.browser === 0 ? 'revalidate' : KJHeaderInspector.fmtDur(cache.browser).replace(/ \(.*\)/, '')),
          KJA.stat('CDN reuse', cache.surrogate != null ? KJHeaderInspector.fmtDur(cache.surrogate).replace(/ \(.*\)/, '') : cache.shared == null ? 'unspecified' : cache.shared === 0 ? 'none' : KJHeaderInspector.fmtDur(cache.shared).replace(/ \(.*\)/, ''))));

        detail.appendChild(h('h3', { text: 'Caching' }));
        detail.appendChild(h('p', { text: cache.summary }));
        var facts = [
          ['Cache-Control', get(r, 'cache-control').join(' | ') || 'not set'],
          ['Surrogate-Control', get(r, 'surrogate-control').join(' | ') || 'not set'],
          ['Expires', first(r, 'expires') || 'not set'],
          ['Age', cache.age == null ? 'not set' : cache.age + ' s'],
          ['Validators', (cache.validators.etag ? 'ETag ' + cache.validators.etag : '') + (cache.validators.etag && cache.validators.lastModified ? ', ' : '') + (cache.validators.lastModified ? 'Last-Modified ' + cache.validators.lastModified : '') || 'none'],
          ['Vary', cache.vary.join(', ') || 'not set'],
          ['Cache status header', cache.cacheStatus ? cache.cacheStatus.header + ': ' + cache.cacheStatus.value + (cache.cacheStatus.kind === 'mixed' ? ' (a hit at one layer and a miss at another)' : '') : 'none found']
        ];
        detail.appendChild(table(['Signal', 'Value'], facts.map(function (f) { return h('tr', null, h('th', { scope: 'row', text: f[0] }), h('td', null, h('code', { text: f[1] }))); })));
        if (cache.findings.length) detail.appendChild(KJA.findings(cache.findings));
        if (cache.cdns.length) {
          detail.appendChild(h('h3', { text: 'CDN and server signals' }));
          detail.appendChild(h('ul', { class: 'kt-list' }, cache.cdns.map(function (c) { return h('li', null, h('strong', { text: c.name }), c.note ? ' ' + c.note : ' signals found in the headers.'); })));
        }

        detail.appendChild(h('h3', { text: 'Security headers' }));
        detail.appendChild(h('p', { class: 'muted', text: 'Grade ' + a.grade.letter + ' is a header hygiene score from the checks below. It is not a security audit. ' + (sec.https ? 'Assuming the response was served over HTTPS.' : 'The URL you gave is plain HTTP.') }));
        detail.appendChild(KJA.findings(sec.checks.map(function (c) { return { level: lvl[c.status], text: c.title + ': ' + c.summary, detail: c.detail }; })));
        if (sec.csp && sec.csp.issues.length) {
          detail.appendChild(h('h4', { text: 'Content-Security-Policy findings' }));
          detail.appendChild(KJA.findings(sec.csp.issues));
        }
        if (sec.cookies.length) {
          detail.appendChild(h('h3', { text: 'Cookies' }));
          detail.appendChild(table(['Cookie', 'Result', 'Notes'], sec.cookies.map(function (c) {
            return h('tr', null, h('th', { scope: 'row', text: c.name || '(unnamed)' }), h('td', { text: c.level === 'ok' ? 'OK' : c.level === 'warn' ? 'Check' : 'Fix' }),
              h('td', { text: c.issues.length ? c.issues.map(function (x) { return x.text; }).join(' ') : 'Secure attributes present.' }));
          })));
        }
        if (sec.cors.length) { detail.appendChild(h('h3', { text: 'CORS' })); detail.appendChild(KJA.findings(sec.cors)); }

        var yaml = fixesToCdnYaml(a.fixes), apache = fixesToApache(a.fixes);
        detail.appendChild(h('h3', { text: 'Suggested fixes' }));
        if (!yaml) detail.appendChild(h('p', { text: 'No header changes to suggest. The checks that apply to this response all passed.' }));
        else {
          detail.appendChild(h('p', { class: 'muted', text: 'Review each value before you deploy. A Content-Security-Policy in particular can break a site, so the suggestion is report-only.' }));
          detail.appendChild(KJA.codeBlock('AEM as a Cloud Service: cdn.yaml', yaml, 'cdn-headers.yaml', 'Response transformations run on every response, including cache hits. Deploy through a Cloud Manager config pipeline.'));
          detail.appendChild(KJA.codeBlock('Apache / Dispatcher: vhost snippet', apache, 'security-headers.conf', 'Needs mod_headers. Place it in the virtual host.'));
          detail.appendChild(h('ul', { class: 'kt-list' }, a.fixes.set.map(function (f) { return h('li', null, h('code', { text: f.header }), ': ' + f.why); })));
        }
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
