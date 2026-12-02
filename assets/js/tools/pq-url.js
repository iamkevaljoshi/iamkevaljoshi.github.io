/* AEM GraphQL persisted query URL helper: build and encode execute URLs, decode and check existing URLs, and
   build cache-control settings. Pure functions, no DOM, nothing is uploaded.
   Source: Adobe Experience League, "Persisted queries" (AEM as a Cloud Service headless GraphQL API). */
(function (root) {
  'use strict';

  var EXEC = '/graphql/execute.json/';
  var NAME_RE = /^[_A-Za-z][_0-9A-Za-z]*$/;          // a GraphQL name
  var SEG_RE = /^[A-Za-z0-9_.\-]+$/;                  // a conservative config or query name

  /* encodeURIComponent leaves ! ' ( ) * alone. Adobe recommends encoding every special character, so encode those too. */
  function strict(s) {
    return encodeURIComponent(String(s)).replace(/[!'()*]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); });
  }
  /* Keeps / and \ readable inside a value, for the case where DispatcherNoCanonURL cannot be used. */
  function strictKeepSlashes(s) {
    return String(s).split(/([\\/])/).map(function (p, i) { return i % 2 ? p : strict(p); }).join('');
  }

  function cleanHost(h) {
    h = String(h == null ? '' : h).trim();
    if (!h) return { host: '' };
    if (!/^https?:\/\//i.test(h)) h = 'https://' + h;
    try {
      var u = new URL(h);
      if (u.username || u.password) return { error: 'Remove the user name and password from the host. Never put credentials in a URL.' };
      return { host: u.origin };
    } catch (e) { return { error: 'The host is not a valid URL.' }; }
  }

  /* o: { host, config, name, vars: [{name, value}], sort, form: 'encoded'|'trailing', keepSlashes } */
  function build(o) {
    var errors = [], findings = [];
    var h = cleanHost(o.host);
    if (h.error) errors.push(h.error);
    var config = String(o.config == null ? '' : o.config).trim().replace(/^\/+|\/+$/g, '');
    var name = String(o.name == null ? '' : o.name).trim().replace(/^\/+|\/+$/g, '');
    if (!config) errors.push('Enter the configuration name, for example wknd.');
    else if (!SEG_RE.test(config)) errors.push('The configuration name can only contain letters, numbers, dots, hyphens and underscores.');
    if (!name) errors.push('Enter the persisted query name, for example adventures-by-activity.');
    else if (!SEG_RE.test(name)) errors.push('The query name can only contain letters, numbers, dots, hyphens and underscores.');
    var vars = (o.vars || []).map(function (v) { return { name: String(v.name == null ? '' : v.name).trim(), value: String(v.value == null ? '' : v.value) }; })
      .filter(function (v) { return v.name !== '' || v.value !== ''; });
    var seen = Object.create(null);
    vars.forEach(function (v) {
      if (!v.name) errors.push('A variable has a value but no name.');
      else if (!NAME_RE.test(v.name)) errors.push('Variable name "' + v.name + '" is not a valid GraphQL name (letters, digits and underscores, not starting with a digit).');
      if (v.name && seen[v.name]) errors.push('Variable "' + v.name + '" is listed more than once.');
      seen[v.name] = true;
    });
    if (errors.length) return { errors: errors };
    if (o.sort !== false) vars.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });

    var encVal = o.keepSlashes ? strictKeepSlashes : strict;
    var base = EXEC + strict(config) + '/' + strict(name);
    var pairsEnc = vars.map(function (v) { return strict(v.name) + '=' + encVal(v.value); });
    var encodedSuffix = vars.map(function (v) { return '%3B' + strict(v.name) + '%3D' + encVal(v.value); }).join('');
    var trailingSuffix = vars.length ? ';' + pairsEnc.join(';') + ';' : '';
    var primary = (h.host || '') + base + (o.form === 'trailing' ? trailingSuffix : encodedSuffix);
    var alt = (h.host || '') + base + (o.form === 'trailing' ? encodedSuffix : trailingSuffix);

    vars.forEach(function (v) {
      if (v.value === '') findings.push({ level: 'warn', text: 'Variable "' + v.name + '" has an empty value.', detail: 'Check that the query accepts an empty string for it. Leave the variable out to use the default declared in the query.' });
      if (v.value.indexOf(';') > -1) findings.push({ level: 'error', text: 'The value of "' + v.name + '" contains a semicolon.', detail: 'Adobe states that when CACHE_GRAPHQL_PERSISTED_QUERIES is enabled for the Dispatcher, a semicolon cannot be used in a variable value. Avoid it, or send the value in a way that does not use the semicolon.' });
      if (/[\\/]/.test(v.value)) findings.push({ level: 'warn', text: 'The value of "' + v.name + '" contains a slash or backslash.', detail: o.keepSlashes ? 'The slashes are left unencoded, which is the workaround Adobe gives when DispatcherNoCanonURL cannot be enabled.' : 'With CACHE_GRAPHQL_PERSISTED_QUERIES enabled, such values are encoded twice at the Dispatcher. Adobe recommends enabling DispatcherNoCanonURL on the vhost, or sending the slashes unencoded.' });
      if (/[^\x20-\x7E]/.test(v.value)) findings.push({ level: 'info', text: 'The value of "' + v.name + '" has non-ASCII characters.', detail: 'They are sent as UTF-8 percent-encoded bytes, which is what Adobe asks for.' });
      if (/^\s|\s$/.test(v.value)) findings.push({ level: 'warn', text: 'The value of "' + v.name + '" has leading or trailing spaces.', detail: 'They are encoded as %20 and sent. Trim them unless they matter.' });
    });
    if (vars.length > 1 && o.form === 'trailing') findings.push({ level: 'info', text: 'Readable form with a trailing semicolon.', detail: 'Adobe says a query with several variables needs either the semicolons encoded (%3B) or a trailing semicolon. Prefer the fully encoded form.' });
    if (o.sort !== false && vars.length > 1) findings.push({ level: 'info', text: 'Variables are sorted by name.', detail: 'A different order is a different URL, so the Dispatcher and CDN cache each order separately. Sorting gives one cache entry per set of values. This is a caching habit, not an Adobe requirement.' });
    if (h.host && /author/i.test(h.host)) findings.push({ level: 'warn', text: 'This looks like an author host.', detail: 'Production front ends should call publish. Author responses use different cache settings and need authentication.' });

    var curl = 'curl -sS ' + shq(primary);
    var fetchCode = 'const url = ' + JSON.stringify(primary) + ';\nconst res = await fetch(url);\nif (!res.ok) throw new Error(`Persisted query failed: ${res.status}`);\nconst { data } = await res.json();';
    var urlBuilder = 'const base = ' + JSON.stringify((h.host || '') + EXEC + config + '/' + name) + ';\nconst variables = ' + JSON.stringify(vars.reduce(function (m, v) { m[v.name] = v.value; return m; }, Object.create(null)), null, 2) + ';\nconst enc = (s) => encodeURIComponent(s).replace(/[!\'()*]/g, (c) => \'%\' + c.charCodeAt(0).toString(16).toUpperCase());\nconst url = base + Object.keys(variables).sort()\n  .map((k) => `%3B${enc(k)}%3D${enc(variables[k])}`).join(\'\');';
    return { errors: [], url: primary, altUrl: alt, path: base, vars: vars, findings: findings, curl: curl, fetchCode: fetchCode, urlBuilder: urlBuilder, form: o.form === 'trailing' ? 'trailing' : 'encoded' };
  }

  function shq(s) { return "'" + String(s).replace(/'/g, "'\\''") + "'"; }

  function safeDecode(s) {
    try { return { v: decodeURIComponent(s) }; } catch (e) { return { error: true }; }
  }

  /* Reads a persisted query URL or path, encoded or not, the way AEM does: decode, then split on semicolons. */
  function parse(input) {
    var raw = String(input == null ? '' : input).trim();
    if (!raw) return { error: 'Paste a persisted query URL or path first.' };
    if (raw.length > 20000) return { error: 'That input is longer than 20,000 characters.' };
    var host = '', rest = raw;
    var m = raw.match(/^(https?:\/\/[^/?#]+)(.*)$/i);
    if (m) { host = m[1]; rest = m[2]; }
    var findings = [];
    var q = rest.search(/[?#]/);
    if (q > -1) {
      findings.push({ level: 'warn', text: 'The URL has a query string or fragment.', detail: 'Persisted query variables go after the query name and are separated by semicolons. Parameters after "?" are not variables. The part after "?" or "#" was ignored.' });
      rest = rest.slice(0, q);
    }
    var idx = rest.toLowerCase().indexOf(EXEC);
    if (idx < 0) {
      var enc = rest.toLowerCase().indexOf(strict(EXEC).toLowerCase());
      if (enc < 0) return { error: 'This is not a persisted query URL. It should contain /graphql/execute.json/<config>/<query name>.' };
      idx = enc; rest = rest.slice(0, enc) + EXEC + rest.slice(enc + strict(EXEC).length);
    }
    var after = rest.slice(idx + EXEC.length);
    if (!after) return { error: 'The URL has nothing after /graphql/execute.json/.' };
    var hadRawSemicolon = after.indexOf(';') > -1, hadEncSemicolon = /%3B/i.test(after);
    var dec = safeDecode(after);
    if (dec.error) return { error: 'The URL has a broken percent sequence, such as a % that is not followed by two hexadecimal digits.' };
    var text = dec.v;
    var slash = text.indexOf('/');
    if (slash < 1) return { error: 'The URL needs both a configuration name and a query name after /graphql/execute.json/.' };
    var config = text.slice(0, slash), tail = text.slice(slash + 1);
    var parts = tail.split(';');
    var name = parts.shift();
    if (!name) return { error: 'The query name is missing.' };
    var trailing = parts.length > 0 && parts[parts.length - 1] === '';
    var vars = [], seen = Object.create(null);
    parts.forEach(function (p, i) {
      if (p === '' ) { if (i !== parts.length - 1) findings.push({ level: 'warn', text: 'There is an empty segment between two semicolons.', detail: 'It was ignored.' }); return; }
      var eq = p.indexOf('=');
      if (eq < 0) { findings.push({ level: 'error', text: 'Segment "' + p.slice(0, 40) + '" has no equals sign.', detail: 'Variables are written name=value.' }); return; }
      var v = { name: p.slice(0, eq), value: p.slice(eq + 1) };
      if (!NAME_RE.test(v.name)) findings.push({ level: 'error', text: 'Variable name "' + v.name.slice(0, 40) + '" is not a valid GraphQL name.', detail: '' });
      if (seen[v.name]) findings.push({ level: 'warn', text: 'Variable "' + v.name + '" appears more than once.', detail: 'Only one value can be used.' });
      seen[v.name] = true;
      if (v.value === '') findings.push({ level: 'warn', text: 'Variable "' + v.name + '" has an empty value.', detail: '' });
      if (/%[0-9A-Fa-f]{2}/.test(v.value)) findings.push({ level: 'warn', text: 'The value of "' + v.name + '" still contains a percent sequence after decoding.', detail: 'It may have been encoded twice. A value that really contains a percent sign should be sent as %25.' });
      if (/[\\/]/.test(v.value)) findings.push({ level: 'info', text: 'The value of "' + v.name + '" contains a slash or backslash.', detail: 'With CACHE_GRAPHQL_PERSISTED_QUERIES enabled these are encoded twice at the Dispatcher unless DispatcherNoCanonURL is enabled or the slashes are sent unencoded.' });
      vars.push(v);
    });
    if (vars.length > 1 && hadRawSemicolon && !hadEncSemicolon && !trailing) findings.push({ level: 'error', text: 'Several variables are separated by raw semicolons and there is no trailing semicolon.', detail: 'Adobe says such URLs need either the semicolons encoded as %3B or a trailing semicolon.' });
    if (!SEG_RE.test(config) || !SEG_RE.test(name)) findings.push({ level: 'warn', text: 'The configuration or query name has unusual characters.', detail: 'Names normally use letters, numbers, dots, hyphens and underscores.' });
    var sortedOk = vars.every(function (v, i) { return i === 0 || vars[i - 1].name <= v.name; });
    if (vars.length > 1 && !sortedOk) findings.push({ level: 'info', text: 'Variables are not in name order.', detail: 'Another order is another URL and another cache entry. Sorting by name keeps one entry per set of values.' });
    if (host && /author/i.test(host)) findings.push({ level: 'warn', text: 'This looks like an author host.', detail: 'Production front ends should call publish.' });
    return { error: null, host: host, config: config, name: name, vars: vars, findings: findings, encoded: hadEncSemicolon, trailing: trailing };
  }

  /* ---------- cache headers ---------- */
  var DEFAULTS = {
    author: { maxAge: 60, sMaxAge: 60, swr: 86400, sie: 86400 },
    publish: { maxAge: 60, sMaxAge: 7200, swr: 86400, sie: 86400 }
  };
  var CM_VARS = { maxAge: 'graphqlCacheControl', sMaxAge: 'graphqlSurrogateControl', swr: 'graphqlStaleWhileRevalidate', sie: 'graphqlStaleIfError' };
  var YEAR = 31536000;

  function cache(o) {
    var errors = [];
    function opt(label, v) {
      if (v === '' || v == null) return null;
      var n = Number(v);
      if (!Number.isFinite(n) || Math.floor(n) !== n || n < 0) { errors.push(label + ' must be a whole number of seconds, zero or more.'); return null; }
      if (n > YEAR) { errors.push(label + ' is above one year (' + YEAR + ' seconds).'); return null; }
      return n;
    }
    var v = { maxAge: opt('Browser max-age', o.maxAge), sMaxAge: opt('CDN max-age', o.sMaxAge), swr: opt('stale-while-revalidate', o.swr), sie: opt('stale-if-error', o.sie) };
    var config = String(o.config || '').trim().replace(/^\/+|\/+$/g, ''), name = String(o.name || '').trim().replace(/^\/+|\/+$/g, '');
    if (!config || !SEG_RE.test(config)) errors.push('Enter a valid configuration name.');
    if (!name || !SEG_RE.test(name)) errors.push('Enter a valid query name.');
    if (errors.length) return { errors: errors };
    var findings = [];
    var eff = {};
    Object.keys(DEFAULTS.publish).forEach(function (k) { eff[k] = v[k] != null ? v[k] : DEFAULTS.publish[k]; });
    if (v.maxAge == null && v.sMaxAge == null && v.swr == null && v.sie == null) findings.push({ level: 'info', text: 'No values entered.', detail: 'The payload below carries only the query. AEM applies the defaults: publish max-age 60, s-maxage 7200, stale-while-revalidate 86400, stale-if-error 86400 (author 60, 60, 86400, 86400).' });
    if (eff.sMaxAge < eff.maxAge) findings.push({ level: 'warn', text: 'The CDN TTL is shorter than the browser TTL.', detail: 'That is unusual. The browser can keep a response longer than the CDN does.' });
    if (eff.sMaxAge >= 3600) findings.push({ level: 'info', text: 'A change can take up to ' + eff.sMaxAge + ' seconds to reach the CDN cache.', detail: 'Persisted query responses are invalidated by TTL. For content that must change quickly, lower the CDN max-age for that query.' });
    if (eff.sMaxAge === 0 && eff.maxAge === 0) findings.push({ level: 'warn', text: 'Both TTLs are zero.', detail: 'Every request reaches AEM Publish. That removes the main benefit of persisted queries.' });
    var cc = {}, sc = {};
    if (v.maxAge != null) cc['max-age'] = v.maxAge;
    if (v.sMaxAge != null) sc['max-age'] = v.sMaxAge;
    if (v.swr != null) sc['stale-while-revalidate'] = v.swr;
    if (v.sie != null) sc['stale-if-error'] = v.sie;
    var body = { query: String(o.query || '').trim() || '{ yourQuery { items { _path } } }' };
    if (Object.keys(cc).length) body['cache-control'] = cc;
    if (Object.keys(sc).length) body['surrogate-control'] = sc;
    var method = o.method === 'POST' ? 'POST' : 'PUT';
    var host = o.host ? cleanHost(o.host) : { host: '' };
    if (host.error) return { errors: [host.error] };
    var url = (host.host || 'https://<author-host>') + '/graphql/persist.json/' + config + '/' + name;
    var curl = 'curl -X ' + method + ' \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer $TOKEN" \\\n  ' + shq(url) + ' \\\n  -d ' + shq(JSON.stringify(body));
    var cm = [];
    Object.keys(CM_VARS).forEach(function (k) { if (v[k] != null) cm.push(CM_VARS[k] + ' = ' + v[k]); });
    return { errors: [], body: JSON.stringify(body, null, 2), curl: curl, cloudManager: cm.join('\n'), effective: eff, findings: findings, method: method };
  }

  var api = { build: build, parse: parse, cache: cache, strict: strict, DEFAULTS: DEFAULTS, EXEC: EXEC };
  root.KJPq = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
