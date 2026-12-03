/* AEM as a Cloud Service log analyser: logic. Reads the server-side logs Adobe documents (AEM Java error log, HTTP request log,
   HTTP access log, Apache HTTPD access and error logs, Dispatcher log). Line by line, constant memory per key, no DOM, nothing is uploaded.
   Formats follow Adobe's "Logging for AEM as a Cloud Service" page. */
(function (root) {
  'use strict';

  var MAX_KEYS = 100000, RESERVOIR = 100000, TOP = 15, MAX_MINUTES = 20000, MAX_OPEN = 50000, MAX_STACK = 400;
  var MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };

  /* ---------- small helpers ---------- */
  function bump(map, key, make, max) {
    var v = map.get(key);
    if (v) return v;
    if (map.size >= max) return null;
    v = make(); map.set(key, v); return v;
  }
  function pct(sorted, p) { if (!sorted.length) return null; var i = Math.max(0, Math.ceil(p / 100 * sorted.length) - 1); return sorted[Math.min(i, sorted.length - 1)]; }
  function reservoirAdd(r, x, n) { if (r.length < RESERVOIR) r.push(x); else { var j = Math.floor(Math.random() * n); if (j < RESERVOIR) r[j] = x; } }
  function stats(r) { var s = r.slice().sort(function (a, b) { return a - b; }); return { n: s.length, p50: pct(s, 50), p95: pct(s, 95), p99: pct(s, 99), max: s.length ? s[s.length - 1] : null }; }
  function topK(arr, item, key, k) {
    if (arr.length < k) { arr.push(item); return; }
    var mi = 0; for (var i = 1; i < arr.length; i++) if (arr[i][key] < arr[mi][key]) mi = i;
    if (item[key] > arr[mi][key]) arr[mi] = item;
  }
  function sortedDesc(map, key, limit) {
    var out = []; map.forEach(function (v, k) { out.push({ key: k, v: v }); });
    out.sort(function (a, b) { return b.v[key] - a.v[key] || (a.key < b.key ? -1 : 1); });
    return out.slice(0, limit);
  }
  function normalise(msg) {
    return String(msg).slice(0, 300)
      .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<uuid>')
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '<ip>')
      .replace(/\b[0-9a-f]{12,}\b/gi, '<hex>')
      .replace(/\d+/g, '#');
  }
  function splitPath(url) {
    var q = url.indexOf('?'); var h = url.indexOf('#');
    var cut = q < 0 ? h : (h < 0 ? q : Math.min(q, h));
    return cut < 0 ? { path: url, query: '' } : { path: url.slice(0, cut), query: url.slice(cut + 1) };
  }
  function groupPath(path, depth) {
    var segs = path.split('/').filter(Boolean);
    if (!segs.length) return '/';
    return '/' + segs.slice(0, depth).map(function (s) { return /^\d+$/.test(s) ? '#' : s.replace(/\.(html|json|model\.json|jpe?g|png|gif|svg|webp|css|js)$/i, ''); }).join('/') + (segs.length > depth ? '/...' : '');
  }
  function maskIp(ip, on) {
    ip = String(ip == null ? '' : ip); if (!on || !ip || ip === '-') return ip;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return ip.split('.').slice(0, 2).join('.') + '.*.*';
    if (ip.indexOf(':') > -1) return ip.split(':').slice(0, 2).join(':') + '::*';
    return ip;
  }
  function maskUser(u, on) {
    u = String(u == null ? '' : u); if (!on || !u || u === '-') return u;
    var at = u.indexOf('@');
    return at > 0 ? u.charAt(0) + '***' + u.slice(at) : u.charAt(0) + '***';
  }
  function utc(y, mo, d, h, mi, s, ms) { return Date.UTC(y, mo, d, h, mi, s, ms || 0); }

  /* ---------- line recognisers ---------- */
  var RE_JAVA = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2}):(\d{2})\.(\d{3}) \[([^\]]+)\] \*([A-Z]+)\* \[/;
  var RE_REQ = /^(\d{2})\/([A-Z][a-z]{2})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-]\d{4}) \[(\d+)\] (>|<-) (.*?) \[([^\]]+)\]\s*$/;
  var RE_ACCESS = /^(\S+) (\S+) (\S+) (\d{2})\/([A-Z][a-z]{2})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-]\d{4}) "([A-Z]+) (\S*)(?: ([^"]*))?" (\d{3}) (\S+) "([^"]*)" "([^"]*)"\s*$/;
  var RE_DISP = /^\[(\d{2})\/([A-Z][a-z]{2})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-]\d{4})\] \[(\w)\] \[([^\]]+)\] "([A-Z]+) ([^"]*)" (\S+) (\d+(?:\.\d+)?)ms \[([^\]]+)\] \[action ([^\]]+)\] "([^"]*)"\s*$/;
  var RE_HERR = /^[A-Z][a-z]{2} ([A-Z][a-z]{2}) (\d{1,2}) (\d{2}):(\d{2}):(\d{2})(?:\.\d+)? (\d{4}) \[([^\]:]+):(\w+)\] \[pid (\d+)(?::tid \d+)?\] (?:\[client [^\]]+\] )?\[([^\]]+)\] ?(.*)$/;
  var RE_EXC = /^(?:Caused by: )?((?:[A-Za-z_$][\w$]*\.)+[A-Za-z_$][\w$]*(?:Exception|Error|Throwable))(?::|$)/;

  var PATTERNS = [
    { id: 'oak-limit', re: /The query read (?:or traversed )?more than \d+ nodes/i, title: 'An Oak query hit the read limit', advice: 'The query was cancelled after reading too many nodes. Add or fix an Oak index for it. Oak documents that queries exceeding the read limit are cancelled with an UnsupportedOperationException.', tool: 'oak-index-generator' },
    { id: 'oak-traversal', re: /Traversed \d+ nodes with filter/i, title: 'A query traversed nodes without an index', advice: 'Oak logs this warning when a query has no usable index and walks the repository. Oak\'s troubleshooting guide says to create an index or change the query.', tool: 'oak-index-generator' },
    { id: 'oom', re: /OutOfMemoryError/, title: 'OutOfMemoryError', advice: 'Look for unbounded collections, large binaries read into memory, or huge query results in the code path shown in the stack trace.' },
    { id: 'login', re: /LoginException|Cannot derive user name for bundle/, title: 'Service user login failed', advice: 'A bundle asked for a resource resolver and no usable service user mapping exists. Check the ServiceUserMapper amendment and the service user with its repoinit.' },
    { id: 'timeout', re: /SocketTimeoutException|ConnectTimeoutException|Read timed out|Connect timed out|connect timed out/, title: 'Outbound call timed out', advice: 'An HTTP call to another system timed out. Set explicit connect and read timeouts, and retry with backoff.' },
    { id: 'anon', re: /Anonymous access not allowed by configuration/, title: 'Anonymous access refused', advice: 'Usually expected on author for unauthenticated requests, and shown in Adobe\'s own example log. Investigate only if it is unexpected or very frequent.' }
  ];

  /* ---------- analyser ---------- */
  function Analyser(opts) {
    opts = opts || {};
    this.depth = Math.min(6, Math.max(1, Number(opts.depth) || 3));
    this.stripQuery = opts.stripQuery !== false;
    this.n = 0; this.blank = 0; this.unparsed = 0; this.unparsedSamples = []; this.cdnLines = 0; this.cur = null;
    this.counts = { java: 0, request: 0, access: 0, dispatcher: 0, httpderror: 0 };
    this.range = {};
    this.java = { levels: Object.create(null), sigs: new Map(), excs: new Map(), minutes: new Map(), loggers: new Map(), patterns: Object.create(null), capped: false, pods: new Map() };
    this.req = { open: new Map(), dropped: 0, orphans: 0, paired: 0, dur: [], durN: 0, status: Object.create(null), groups: new Map(), slow: [], methods: Object.create(null), pods: new Map(), capped: false };
    this.acc = { status: Object.create(null), paths: new Map(), errs: new Map(), uas: new Map(), users: new Map(), ips: new Map(), methods: Object.create(null), big: [], probes: new Map(), pods: new Map(), minutes: new Map(), bytes: 0, capped: false };
    this.disp = { actions: Object.create(null), dur: [], durN: 0, status: Object.create(null), miss: new Map(), slow: [], farms: Object.create(null), hosts: new Map(), capped: false };
    this.herr = { levels: Object.create(null), modules: Object.create(null), codes: new Map(), msgs: new Map(), restarts: 0, starts: 0, capped: false };
  }
  var P = Analyser.prototype;

  P.seen = function (kind, ts) {
    if (isNaN(ts)) return;
    var r = this.range[kind] || (this.range[kind] = { min: ts, max: ts });
    if (ts < r.min) r.min = ts; if (ts > r.max) r.max = ts;
  };

  P.commitJava = function () {
    var e = this.cur; if (!e) return; this.cur = null;
    var J = this.java;
    J.levels[e.level] = (J.levels[e.level] || 0) + 1;
    var pod = bump(J.pods, e.pod, function () { return { n: 0, e: 0 }; }, 200); if (pod) { pod.n++; if (e.level === 'ERROR') pod.e++; }
    var lg = bump(J.loggers, e.logger, function () { return { n: 0, e: 0, w: 0 }; }, MAX_KEYS); if (lg) { lg.n++; if (e.level === 'ERROR') lg.e++; else if (e.level === 'WARN') lg.w++; }
    if (e.level === 'ERROR' || e.level === 'WARN') {
      var mk = Math.floor(e.ts / 60000);
      var mb = bump(J.minutes, mk, function () { return { e: 0, w: 0 }; }, MAX_MINUTES); if (mb) { if (e.level === 'ERROR') mb.e++; else mb.w++; }
      var key = e.level + '|' + e.logger + '|' + normalise(e.msg);
      var sg = bump(J.sigs, key, function () { return { level: e.level, logger: e.logger, msg: e.msg.slice(0, 300), n: 0, first: e.ts, last: e.ts, exc: e.exc || '', cause: e.cause || '', threads: new Set() }; }, MAX_KEYS);
      if (sg) { sg.n++; if (e.ts < sg.first) sg.first = e.ts; if (e.ts > sg.last) sg.last = e.ts; if (!sg.exc && e.exc) sg.exc = e.exc; if (!sg.cause && e.cause) sg.cause = e.cause; } else J.capped = true;
      var ex = e.cause || e.exc;
      if (ex) { var eb = bump(J.excs, ex, function () { return { n: 0, logger: e.logger, level: e.level, first: e.ts, last: e.ts }; }, MAX_KEYS); if (eb) { eb.n++; if (e.ts < eb.first) eb.first = e.ts; if (e.ts > eb.last) eb.last = e.ts; } }
    }
    var hay = e.msg + (e.exc ? ' ' + e.exc : '') + (e.cause ? ' ' + e.cause : '') + (e.extra || '');
    for (var i = 0; i < PATTERNS.length; i++) if (PATTERNS[i].re.test(hay)) { var pp = J.patterns[PATTERNS[i].id] || (J.patterns[PATTERNS[i].id] = { n: 0, first: e.ts, last: e.ts, sample: e.msg.slice(0, 200) }); pp.n++; if (e.ts < pp.first) pp.first = e.ts; if (e.ts > pp.last) pp.last = e.ts; }
  };

  P.addLine = function (line) {
    this.n++;
    if (!line || !line.trim()) { this.blank++; return; }
    var c0 = line.charCodeAt(0), m;
    if (c0 >= 48 && c0 <= 57) {                                        // starts with a digit: Java error log or request log
      if (line.charCodeAt(2) === 46 && (m = RE_JAVA.exec(line))) {
        this.commitJava();
        var ts = utc(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +m[6], +m[7]);
        var i = m[0].length - 1, depth = 0, j = i;
        for (; j < line.length; j++) { var ch = line.charCodeAt(j); if (ch === 91) depth++; else if (ch === 93) { depth--; if (depth === 0) break; } }
        var rest = j < line.length ? line.slice(j + 2) : '';
        var sp = rest.indexOf(' ');
        var logger = sp < 0 ? rest : rest.slice(0, sp), msg = sp < 0 ? '' : rest.slice(sp + 1);
        this.counts.java++; this.seen('java', ts);
        this.cur = { ts: ts, pod: m[8], level: m[9], logger: logger, msg: msg, exc: '', cause: '', stack: 0, extra: '' };
        return;
      }
      if (line.charCodeAt(2) === 47 && (m = RE_REQ.exec(line))) { this.addRequest(m); return; }
    }
    if (c0 === 91 && (m = RE_DISP.exec(line))) { this.addDispatcher(m); return; }
    if (c0 === 123) { if (line.indexOf('"cache"') > -1 || line.indexOf('"ttfb"') > -1) { this.cdnLines++; return; } }
    if ((m = RE_ACCESS.exec(line))) { this.addAccess(m); return; }
    if (c0 >= 65 && c0 <= 90 && (m = RE_HERR.exec(line))) { this.addHttpdError(m); return; }
    // not a known entry: part of a Java stack trace when one is open
    if (this.cur) {
      var e = this.cur;
      if (e.stack < MAX_STACK) {
        e.stack++;
        var x = RE_EXC.exec(line.trim());
        if (x) { if (/^Caused by:/.test(line.trim())) e.cause = x[1]; else if (!e.exc) e.exc = x[1]; }
        if (e.extra.length < 600) e.extra += ' ' + line.trim().slice(0, 200);
      }
      return;
    }
    this.unparsed++; if (this.unparsedSamples.length < 5) this.unparsedSamples.push(line.slice(0, 160));
  };

  function reqTs(m) { return utc(+m[3], MON[m[2]], +m[1], +m[4], +m[5], +m[6]) - ((parseInt(m[7].slice(0, 3), 10) * 60 + (m[7].charAt(0) === '-' ? -1 : 1) * parseInt(m[7].slice(3), 10)) * 60000); }

  P.addRequest = function (m) {
    var R = this.req, ts = reqTs(m), id = m[8];
    this.counts.request++; this.seen('request', ts);
    if (m[9] === '>') {
      var sp = m[10].split(' ');
      var rec = { ts: ts, method: sp[0] || '?', url: sp[1] || '', pod: m[11] };
      var stack = R.open.get(id);
      if (!stack) { if (R.open.size >= MAX_OPEN) { R.dropped++; return; } stack = []; R.open.set(id, stack); }
      if (stack.length < 20) stack.push(rec); else R.dropped++;
      return;
    }
    var parts = m[10].split(' ');
    var status = parts[0], dm = /^(\d+(?:\.\d+)?)ms$/.exec(parts[parts.length - 1] || '');
    var st = R.open.get(id), rq = st && st.length ? st.pop() : null;
    if (st && !st.length) R.open.delete(id);
    if (!rq) { R.orphans++; return; }
    var ms = dm ? parseFloat(dm[1]) : NaN;
    R.paired++;
    var cls = /^\d/.test(status) ? status.charAt(0) + 'xx' : 'other';
    R.status[cls] = (R.status[cls] || 0) + 1;
    R.methods[rq.method] = (R.methods[rq.method] || 0) + 1;
    var pod = bump(R.pods, rq.pod, function () { return { n: 0, ms: 0 }; }, 200); if (pod) { pod.n++; if (!isNaN(ms)) pod.ms += ms; }
    if (isNaN(ms)) return;
    R.durN++; reservoirAdd(R.dur, ms, R.durN);
    var sq = splitPath(rq.url), g = rq.method + ' ' + groupPath(sq.path, this.depth);
    var gr = bump(R.groups, g, function () { return { n: 0, ms: 0, max: 0, e5: 0 }; }, MAX_KEYS);
    if (gr) { gr.n++; gr.ms += ms; if (ms > gr.max) gr.max = ms; if (cls === '5xx') gr.e5++; } else R.capped = true;
    topK(R.slow, { ms: ms, method: rq.method, url: this.stripQuery ? sq.path : rq.url, status: status, ts: rq.ts }, 'ms', TOP * 2);
  };

  P.addAccess = function (m) {
    var A = this.acc, ts = utc(+m[6], MON[m[5]], +m[4], +m[7], +m[8], +m[9]) - ((parseInt(m[10].slice(0, 3), 10) * 60 + (m[10].charAt(0) === '-' ? -1 : 1) * parseInt(m[10].slice(3), 10)) * 60000);
    this.counts.access++; this.seen('access', ts);
    var status = +m[14], cls = Math.floor(status / 100) + 'xx', method = m[11], sq = splitPath(m[12]), bytes = m[15] === '-' ? 0 : parseInt(m[15], 10) || 0;
    A.status[cls] = (A.status[cls] || 0) + 1; A.methods[method] = (A.methods[method] || 0) + 1; A.bytes += bytes;
    var pod = bump(A.pods, m[1], function () { return { n: 0, e5: 0 }; }, 200); if (pod) { pod.n++; if (status >= 500) pod.e5++; }
    var mk = Math.floor(ts / 60000); var mb = bump(A.minutes, mk, function () { return { n: 0, e5: 0 }; }, MAX_MINUTES); if (mb) { mb.n++; if (status >= 500) mb.e5++; }
    var path = sq.path;
    var pb = bump(A.paths, path, function () { return { n: 0, bytes: 0, e4: 0, e5: 0 }; }, MAX_KEYS);
    if (pb) { pb.n++; pb.bytes += bytes; if (status >= 400 && status < 500) pb.e4++; else if (status >= 500) pb.e5++; } else A.capped = true;
    if (status >= 400) { var eb = bump(A.errs, status + ' ' + path, function () { return { n: 0, status: status }; }, MAX_KEYS); if (eb) eb.n++; }
    var ua = m[17]; var ub = bump(A.uas, ua.slice(0, 300), function () { return { n: 0 }; }, MAX_KEYS); if (ub) ub.n++;
    if (m[3] !== '-') { var us = bump(A.users, m[3], function () { return { n: 0 }; }, MAX_KEYS); if (us) us.n++; }
    if (m[2] !== '-') { var ip = bump(A.ips, m[2], function () { return { n: 0, e4: 0, e5: 0 }; }, MAX_KEYS); if (ip) { ip.n++; if (status >= 400 && status < 500) ip.e4++; else if (status >= 500) ip.e5++; } }
    if (bytes > 0) topK(A.big, { bytes: bytes, path: path, status: status }, 'bytes', TOP);
    if (/\/(?:wp-login\.php|wp-admin|xmlrpc\.php|phpmyadmin|\.env|\.git\/|\.aws\/|cgi-bin\/|vendor\/phpunit|server-status|actuator)/i.test(path)) { var pr = bump(A.probes, path, function () { return { n: 0 }; }, 5000); if (pr) pr.n++; }
  };

  P.addDispatcher = function (m) {
    var D = this.disp, ts = utc(+m[3], MON[m[2]], +m[1], +m[4], +m[5], +m[6]) - ((parseInt(m[7].slice(0, 3), 10) * 60 + (m[7].charAt(0) === '-' ? -1 : 1) * parseInt(m[7].slice(3), 10)) * 60000);
    this.counts.dispatcher++; this.seen('dispatcher', ts);
    var action = m[15].trim(), status = m[12], ms = parseFloat(m[13]), sq = splitPath(m[11]);
    D.actions[action] = (D.actions[action] || 0) + 1;
    D.status[status] = (D.status[status] || 0) + 1;
    D.farms[m[14]] = (D.farms[m[14]] || 0) + 1;
    D.durN++; reservoirAdd(D.dur, ms, D.durN);
    if (action === 'miss') { var mb = bump(D.miss, sq.path, function () { return { n: 0, ms: 0 }; }, MAX_KEYS); if (mb) { mb.n++; mb.ms += ms; } else D.capped = true; }
    topK(D.slow, { ms: ms, method: m[10], url: this.stripQuery ? sq.path : m[11], status: status, action: action }, 'ms', TOP * 2);
    if (m[16]) { var hb = bump(D.hosts, m[16], function () { return { n: 0 }; }, 200); if (hb) hb.n++; }
  };

  P.addHttpdError = function (m) {
    var H = this.herr, ts = utc(+m[6], MON[m[1]], +m[2], +m[3], +m[4], +m[5]);
    this.counts.httpderror++; this.seen('httpderror', ts);
    H.levels[m[8]] = (H.levels[m[8]] || 0) + 1; H.modules[m[7]] = (H.modules[m[7]] || 0) + 1;
    var rest = m[11], code = /^(AH\d+):\s*(.*)$/.exec(rest), msg = code ? code[2] : rest;
    if (code) { var cb = bump(H.codes, code[1], function () { return { n: 0, sample: msg.slice(0, 160), level: m[8] }; }, 2000); if (cb) cb.n++; }
    var key = m[8] + '|' + normalise(msg);
    var mb = bump(H.msgs, key, function () { return { n: 0, level: m[8], msg: msg.slice(0, 240) }; }, MAX_KEYS); if (mb) mb.n++; else H.capped = true;
    if (/caught SIGTERM/i.test(msg)) H.restarts++;
    if (/resuming normal operations/i.test(msg)) H.starts++;
  };

  /* ---------- summary ---------- */
  var BUCKETS = [1, 5, 10, 15, 30, 60, 120, 360, 720, 1440];
  function timeline(minutes, keys) {
    var ks = Array.from(minutes.keys()); if (!ks.length) return { width: 0, bars: [] };
    var min = Math.min.apply(null, ks), max = Math.max.apply(null, ks), span = max - min + 1, w = BUCKETS[BUCKETS.length - 1];
    for (var i = 0; i < BUCKETS.length; i++) if (span / BUCKETS[i] <= 48) { w = BUCKETS[i]; break; }
    var bars = new Map();
    minutes.forEach(function (v, k) { var b = Math.floor(k / w) * w; var o = bars.get(b); if (!o) { o = {}; keys.forEach(function (kk) { o[kk] = 0; }); bars.set(b, o); } keys.forEach(function (kk) { o[kk] += v[kk] || 0; }); });
    var out = Array.from(bars.keys()).sort(function (a, b) { return a - b; }).map(function (b) { var o = bars.get(b); o.t = b * 60000; return o; });
    return { width: w, bars: out };
  }
  function iso(ts) { return new Date(ts).toISOString().replace('T', ' ').slice(0, 19); }

  P.finish = function () {
    this.commitJava();
    var S = { lines: this.n, blank: this.blank, unparsed: this.unparsed, unparsedSamples: this.unparsedSamples, counts: this.counts, cdnLines: this.cdnLines, range: {}, findings: [], formats: [] };
    var self = this;
    Object.keys(this.range).forEach(function (k) { S.range[k] = { from: iso(self.range[k].min), to: iso(self.range[k].max) }; });
    var f = S.findings;
    Object.keys(this.counts).forEach(function (k) { if (self.counts[k]) S.formats.push(k); });

    if (this.counts.java) {
      var J = this.java, sigs = sortedDesc(J.sigs, 'n', TOP).map(function (x) { return { level: x.v.level, logger: x.v.logger, msg: x.v.msg, n: x.v.n, first: iso(x.v.first), last: iso(x.v.last), exc: x.v.exc, cause: x.v.cause }; });
      var excs = sortedDesc(J.excs, 'n', TOP).map(function (x) { return { exc: x.key, n: x.v.n, logger: x.v.logger, first: iso(x.v.first), last: iso(x.v.last) }; });
      var loggers = sortedDesc(J.loggers, 'e', TOP).filter(function (x) { return x.v.e || x.v.w; }).map(function (x) { return { logger: x.key, n: x.v.n, errors: x.v.e, warns: x.v.w }; });
      var tl = timeline(J.minutes, ['e', 'w']);
      var found = [];
      PATTERNS.forEach(function (p) { var hit = J.patterns[p.id]; if (hit) found.push({ id: p.id, title: p.title, advice: p.advice, tool: p.tool || '', n: hit.n, first: iso(hit.first), last: iso(hit.last), sample: hit.sample }); });
      var errN = J.levels.ERROR || 0, warnN = J.levels.WARN || 0;
      S.java = { entries: this.counts.java, levels: J.levels, errors: errN, warns: warnN, sigs: sigs, excs: excs, loggers: loggers, timeline: tl, patterns: found, pods: sortedDesc(J.pods, 'n', 10).map(function (x) { return { pod: x.key, n: x.v.n, errors: x.v.e }; }), capped: J.capped };
      if (errN) f.push({ level: 'warn', text: errN.toLocaleString('en-US') + ' ERROR entries in the Java log.', detail: sigs.length && sigs[0].level === 'ERROR' ? 'Most frequent: ' + sigs[0].logger + ' (' + sigs[0].n + ' times).' : '' });
      found.forEach(function (p) { f.push({ level: p.id === 'oom' || p.id === 'oak-limit' ? 'error' : p.id === 'anon' ? 'info' : 'warn', text: p.title + ': ' + p.n + ' time' + (p.n === 1 ? '' : 's') + '.', detail: p.advice }); });
      if (J.capped) f.push({ level: 'info', text: 'More distinct error messages than the in-browser limit.', detail: 'Totals are complete, but the lowest-volume messages were not tracked separately.' });
    }
    if (this.counts.request) {
      var R = this.req, open = 0; R.open.forEach(function (s) { open += s.length; });
      var groups = sortedDesc(R.groups, 'ms', TOP).map(function (x) { return { group: x.key, n: x.v.n, total: Math.round(x.v.ms), avg: Math.round(x.v.ms / x.v.n), max: Math.round(x.v.max), e5: x.v.e5 }; });
      var slow = R.slow.slice().sort(function (a, b) { return b.ms - a.ms; }).slice(0, TOP).map(function (s) { return { ms: Math.round(s.ms), method: s.method, url: s.url, status: s.status, at: iso(s.ts) }; });
      S.request = { entries: this.counts.request, paired: R.paired, open: open, orphans: R.orphans, dropped: R.dropped, dur: stats(R.dur), status: R.status, methods: R.methods, groups: groups, slow: slow, pods: sortedDesc(R.pods, 'n', 10).map(function (x) { return { pod: x.key, n: x.v.n, avg: Math.round(x.v.ms / Math.max(1, x.v.n)) }; }) };
      if (open + R.orphans > 0) f.push({ level: 'info', text: (open + R.orphans).toLocaleString('en-US') + ' request log entries had no matching partner.', detail: 'Request and response lines are paired by their id. Unpaired lines are normal at the start and end of a file, and for requests still running when the log was cut.' });
      if (S.request.dur.p95 != null) f.push({ level: 'info', text: 'Request time: median ' + Math.round(S.request.dur.p50) + ' ms, 95th percentile ' + Math.round(S.request.dur.p95) + ' ms, slowest ' + Math.round(S.request.dur.max) + ' ms.', detail: 'These are requests that reached AEM. Requests answered by the CDN or the Dispatcher cache are not in this log.' });
    }
    if (this.counts.access) {
      var A = this.acc, total = this.counts.access;
      var e5 = A.status['5xx'] || 0, e4 = A.status['4xx'] || 0;
      S.access = { entries: total, status: A.status, methods: A.methods, bytes: A.bytes, paths: sortedDesc(A.paths, 'n', TOP).map(function (x) { return { path: x.key, n: x.v.n, bytes: x.v.bytes, e4: x.v.e4, e5: x.v.e5 }; }),
        errs: sortedDesc(A.errs, 'n', TOP).map(function (x) { return { key: x.key, n: x.v.n, status: x.v.status }; }), uas: sortedDesc(A.uas, 'n', TOP).map(function (x) { return { ua: x.key, n: x.v.n }; }),
        users: sortedDesc(A.users, 'n', TOP).map(function (x) { return { user: x.key, n: x.v.n }; }), ips: sortedDesc(A.ips, 'n', TOP).map(function (x) { return { ip: x.key, n: x.v.n, e4: x.v.e4, e5: x.v.e5 }; }),
        big: A.big.slice().sort(function (a, b) { return b.bytes - a.bytes; }), probes: sortedDesc(A.probes, 'n', 10).map(function (x) { return { path: x.key, n: x.v.n }; }),
        pods: sortedDesc(A.pods, 'n', 10).map(function (x) { return { pod: x.key, n: x.v.n, e5: x.v.e5 }; }), timeline: timeline(A.minutes, ['n', 'e5']), capped: A.capped };
      if (e5) f.push({ level: e5 / total >= 0.01 ? 'warn' : 'info', text: e5.toLocaleString('en-US') + ' responses with a 5xx status (' + (Math.round(1000 * e5 / total) / 10) + '% of access log entries).', detail: 'Cross-check with the Java error log for the same period.' });
      if (e4 / total >= 0.2) f.push({ level: 'info', text: (Math.round(1000 * e4 / total) / 10) + '% of requests returned a 4xx status.', detail: 'Look at the top 4xx URLs: broken links, missing assets or bots probing paths.' });
      if (S.access.probes.length) f.push({ level: 'info', text: 'Requests for common scanner paths such as wp-login.php or .env were seen.', detail: 'They are usually harmless noise, but they are a good reason to have traffic filter rules and a 404 that is cheap to serve.' });
    }
    if (this.counts.dispatcher) {
      var D = this.disp, hit = D.actions.hit || 0, miss = D.actions.miss || 0;
      S.dispatcher = { entries: this.counts.dispatcher, actions: D.actions, status: D.status, farms: D.farms, dur: stats(D.dur), hitShare: hit + miss ? Math.round(1000 * hit / (hit + miss)) / 10 : null,
        miss: sortedDesc(D.miss, 'n', TOP).map(function (x) { return { path: x.key, n: x.v.n, avg: Math.round(x.v.ms / x.v.n) }; }),
        slow: D.slow.slice().sort(function (a, b) { return b.ms - a.ms; }).slice(0, TOP).map(function (s) { return { ms: Math.round(s.ms), method: s.method, url: s.url, status: s.status, action: s.action }; }),
        hosts: sortedDesc(D.hosts, 'n', 5).map(function (x) { return { host: x.key, n: x.v.n }; }), capped: D.capped };
      if (S.dispatcher.hitShare != null) f.push({ level: 'info', text: 'Dispatcher cache: ' + hit.toLocaleString('en-US') + ' hit and ' + miss.toLocaleString('en-US') + ' miss entries (' + S.dispatcher.hitShare + '% hit).', detail: 'This is the Dispatcher layer only. For the CDN layer use the CDN log analyser.' });
    }
    if (this.counts.httpderror) {
      var H = this.herr;
      S.httpderror = { entries: this.counts.httpderror, levels: H.levels, modules: H.modules, restarts: H.restarts, starts: H.starts,
        codes: sortedDesc(H.codes, 'n', TOP).map(function (x) { return { code: x.key, n: x.v.n, sample: x.v.sample, level: x.v.level }; }), msgs: sortedDesc(H.msgs, 'n', TOP).map(function (x) { return { level: x.v.level, msg: x.v.msg, n: x.v.n }; }), capped: H.capped };
      var bad = (H.levels.error || 0) + (H.levels.crit || 0) + (H.levels.alert || 0) + (H.levels.emerg || 0);
      if (bad) f.push({ level: 'warn', text: bad.toLocaleString('en-US') + ' Apache entries at error level or above.', detail: 'See the top messages below.' });
      if (H.restarts) f.push({ level: 'info', text: H.restarts + ' web server shutdown message' + (H.restarts === 1 ? '' : 's') + ' (caught SIGTERM).', detail: 'Pods are replaced during deployments, scaling and maintenance, so this is normal in small numbers. Frequent restarts deserve a look.' });
    }
    if (this.cdnLines) f.push({ level: 'info', text: this.cdnLines.toLocaleString('en-US') + ' CDN log lines (JSON) were skipped.', detail: 'Use the CDN log analyser for those.' });
    if (this.unparsed) f.push({ level: 'warn', text: this.unparsed.toLocaleString('en-US') + ' lines were not recognised as any documented AEM log format.', detail: 'First unrecognised: ' + this.unparsedSamples.slice(0, 2).join(' | ') });
    if (!S.formats.length && !this.cdnLines) f.push({ level: 'error', text: 'No AEM log entries were recognised.', detail: 'Download error.log, request.log or access.log from Cloud Manager, or the Apache and Dispatcher logs for publish.' });
    return S;
  };

  /* ---------- sample ---------- */
  function sampleFiles() {
    var rnd = (function (seed) { return function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; })(7);
    var pick = function (a) { return a[Math.floor(rnd() * a.length)]; };
    var pod = 'cm-p12345-e67890-aem-publish-86657cbb55-xrnzq', auth = 'cm-p12345-e67890-aem-author-59555cb5b8-q7l9s';
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    var java = [], req = [], acc = [], disp = [], herr = [];
    var paths = ['/content/wknd/us/en.html', '/content/wknd/us/en/adventures.html', '/content/wknd/us/en/magazine.html', '/etc.clientlibs/wknd/clientlibs/clientlib-site.min.css', '/content/dam/wknd/en/hero.jpg', '/graphql/execute.json/wknd/adventures', '/content/wknd/us/en/search.html?q=surf'];
    var uas = ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'curl/8.4.0'];
    for (var i = 0; i < 400; i++) {
      var mm = Math.floor(i / 20), ss = (i * 3) % 60, d = '17/Jul/2026:09:' + two(mm) + ':' + two(ss) + ' +0000', pth = pick(paths);
      var st = rnd() < 0.03 ? 500 : rnd() < 0.08 ? 404 : 200;
      if (i % 97 === 0) pth = '/wp-login.php';
      acc.push(pod + ' - - ' + d + ' "GET ' + pth + ' HTTP/1.1" ' + st + ' ' + Math.floor(300 + rnd() * 9000) + ' "-" "' + pick(uas) + '"');
      var act = pick(['hit', 'hit', 'miss', 'none']);
      disp.push('[17/Jul/2026:09:' + two(mm) + ':' + two(ss) + ' +0000] [I] [' + pod + '] "GET ' + pth + '" ' + (act === 'none' ? '302' : '-') + ' ' + Math.floor(3 + rnd() * (act === 'miss' ? 900 : 30)) + 'ms [publishfarm/0] [action ' + act + '] "publish-p12345-e67890.adobeaemcloud.com"');
      var id = 100 + i, dur = Math.floor(5 + rnd() * (i % 50 === 0 ? 4000 : 300));
      req.push('17/Jul/2026:09:' + two(mm) + ':' + two(ss) + ' +0000 [' + id + '] > GET ' + pth + ' HTTP/1.1 [' + auth + ']');
      req.push('17/Jul/2026:09:' + two(mm) + ':' + two(ss) + ' +0000 [' + id + '] <- ' + st + ' text/html;charset=utf-8 ' + dur + 'ms [' + auth + ']');
    }
    req.push('17/Jul/2026:09:20:05 +0000 [9999] > POST /bin/wknd/submit HTTP/1.1 [' + auth + ']');
    for (var k = 0; k < 40; k++) {
      var t = '17.07.2026 09:' + two(k % 20) + ':' + two((k * 7) % 60) + '.' + (100 + k);
      var r = k % 8;
      if (r === 0) { java.push(t + ' [' + auth + '] *ERROR* [qtp501076283-1809] com.example.wknd.core.services.impl.OrderServiceImpl Failed to submit order 4711 to https://api.example.com/orders'); java.push('java.net.SocketTimeoutException: Read timed out'); java.push('\tat java.net.SocketInputStream.socketRead0(Native Method)'); java.push('\tat com.example.wknd.core.services.impl.OrderServiceImpl.submit(OrderServiceImpl.java:88)'); }
      else if (r === 1) java.push(t + ' [' + auth + '] *WARN* [73.91.59.34 [1592850810364] GET /content/wknd/us/en/search.html HTTP/1.1] org.apache.jackrabbit.oak.plugins.index.Cursors$TraversingCursor Traversed ' + (1000 * (k + 1)) + ' nodes with filter Filter(query=select [jcr:path] from [nt:base] where [sling:resourceType] = $1, path=*) consider creating an index or changing the query');
      else if (r === 2) { java.push(t + ' [' + auth + '] *ERROR* [sling-oak-observation-12] com.example.wknd.core.listeners.AssetListener Error processing event'); java.push('org.apache.sling.api.resource.LoginException: Cannot derive user name for bundle com.example.wknd.core [123] and sub service null'); java.push('\tat org.apache.sling.serviceusermapping.impl.ServiceUserMapperImpl.getServiceUserID(ServiceUserMapperImpl.java:200)'); java.push('Caused by: java.lang.IllegalStateException: No mapping'); }
      else if (r === 3) java.push(t + ' [' + auth + '] *INFO* [73.91.59.34 [1592850810370] GET /libs/granite/core/content/login.html HTTP/1.1] org.apache.sling.auth.core.impl.SlingAuthenticator getAnonymousResolver: Anonymous access not allowed by configuration - requesting credentials');
      else java.push(t + ' [' + auth + '] *INFO* [FelixLogListener] org.apache.sling.i18n Service [' + (5000 + k) + ', [java.util.ResourceBundle]] ServiceEvent REGISTERED');
    }
    herr.push('Fri Jul 17 09:00:01.093820 2026 [mpm_worker:notice] [pid 1:tid 140272153361288] [' + pod + '] AH00292: Apache/2.4.43 (Unix) configured -- resuming normal operations');
    herr.push('Fri Jul 17 09:10:34.517189 2026 [mpm_worker:notice] [pid 1:tid 140293638175624] [' + pod + '] AH00295: caught SIGTERM, shutting down');
    herr.push('Fri Jul 17 09:12:02.001122 2026 [proxy:error] [pid 12:tid 140272153361111] [client 10.0.0.5:4433] [' + pod + '] AH00898: Error during SSL Handshake with remote server');
    return [{ name: 'error.log', text: java.join('\n') }, { name: 'request.log', text: req.join('\n') }, { name: 'access.log', text: acc.join('\n') }, { name: 'dispatcher.log', text: disp.join('\n') }, { name: 'httpd_error.log', text: herr.join('\n') }];
  }

  var api = { Analyser: Analyser, PATTERNS: PATTERNS.map(function (p) { return { id: p.id, title: p.title, advice: p.advice, tool: p.tool || '' }; }), maskIp: maskIp, maskUser: maskUser, sampleFiles: sampleFiles, normalise: normalise, groupPath: groupPath };
  root.KJAemLog = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
