/* AEM as a Cloud Service CDN log analyser: logic. Runs in the browser; nothing is uploaded.
   Log format: Adobe Experience League, "Logging for AEM as a Cloud Service" > CDN Log. Fields used:
   timestamp, ttfb, cli_ip, cli_country, rid, req_ua, host, url, method, res_ctype, cache (HIT, MISS or PASS), status, res_age, pop, rules.
   Optional custom properties added with logProperty in cdn.yaml (for example bot_name and cli_network).
   cdn.yaml syntax: Experience League, "Configuring Traffic at the CDN" (trafficFilters, rateLimit, requestTransformations, logProperty).
   Bot tokens: vendor documentation (OpenAI, Anthropic, Perplexity, Common Crawl) and common tools. The list is curated and not exhaustive; vendors change tokens.
   Everything here describes the SHAPE of your traffic. It is not a billing calculation: Adobe's content request definition and its list of excluded bots are authoritative. */
(function (root) {
  'use strict';

  var MAX_KEYS = 300000, MAX_VARIANTS = 400, MAX_QUERY_BASES = 50000, RESERVOIR = 100000, MAX_BUCKETS = 5000;

  /* ---------- bot classification ---------- */
  var BOTS = [
    { cat: 'AI search and answer bots', tokens: ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot'] },
    { cat: 'AI training crawlers', tokens: ['GPTBot', 'ClaudeBot', 'CCBot', 'Bytespider', 'Amazonbot', 'meta-externalagent'] },
    { cat: 'AI user-triggered fetchers', tokens: ['ChatGPT-User', 'Claude-User', 'Perplexity-User'] },
    { cat: 'Search engines', tokens: ['Googlebot', 'Bingbot', 'Applebot', 'DuckDuckBot', 'YandexBot', 'Baiduspider', 'Slurp'] },
    { cat: 'SEO and marketing tools', tokens: ['SemrushBot', 'AhrefsBot', 'MJ12bot', 'DotBot', 'ScreamingFrog', 'Screaming Frog'] },
    { cat: 'Uptime and monitoring', tokens: ['Pingdom', 'UptimeRobot', 'StatusCake', 'Site24x7', 'Datadog', 'NewRelic', 'GoogleStackdriverMonitoring'] },
    { cat: 'HTTP libraries and tools', tokens: ['curl/', 'Wget/', 'python-requests', 'python-urllib', 'Go-http-client', 'okhttp', 'Java/', 'Apache-HttpClient', 'libwww-perl', 'axios/', 'node-fetch', 'Scrapy', 'HeadlessChrome', 'PhantomJS', 'aiohttp', 'httpx'] }
  ];
  var BOT_INDEX = [];
  BOTS.forEach(function (b) { b.tokens.forEach(function (t) { BOT_INDEX.push({ lower: t.toLowerCase(), token: t, cat: b.cat }); }); });
  var CAT_HUMAN = 'Browsers (probably people)', CAT_NOUA = 'No user agent', CAT_OTHER_BOT = 'Other self-declared bots', CAT_UNK = 'Unclassified';
  var WELL_KNOWN = { 'AI search and answer bots': 1, 'AI training crawlers': 1, 'AI user-triggered fetchers': 1, 'Search engines': 1, 'SEO and marketing tools': 1 };

  var UA_CACHE = new Map();
  function classifyUa(ua) {
    var key = ua == null ? '' : String(ua), hit = UA_CACHE.get(key);
    if (hit) return hit;
    var res = classifyUaUncached(key);
    if (UA_CACHE.size < 50000) UA_CACHE.set(key, res);
    return res;
  }
  function classifyUaUncached(ua) {
    if (!ua || !String(ua).trim() || ua === '-') return { cat: CAT_NOUA, token: '' };
    var l = String(ua).toLowerCase();
    for (var i = 0; i < BOT_INDEX.length; i++) if (l.indexOf(BOT_INDEX[i].lower) > -1) return { cat: BOT_INDEX[i].cat, token: BOT_INDEX[i].token };
    if (/bot[\/ ;)]|bot$|crawl|spider|scrap|harvest|fetcher|checker/i.test(l)) return { cat: CAT_OTHER_BOT, token: '' };
    if (/mozilla\/\d/.test(l) && /(chrome|safari|firefox|edg\/|gecko|opr\/)/.test(l)) return { cat: CAT_HUMAN, token: '' };
    return { cat: CAT_UNK, token: '' };
  }

  /* ---------- helpers ---------- */
  var CT_CACHE = new Map();
  function ctypeGroup(raw) {
    var key = raw == null ? '' : String(raw), hit = CT_CACHE.get(key);
    if (hit) return hit;
    var res = ctypeGroupUncached(key);
    if (CT_CACHE.size < 5000) CT_CACHE.set(key, res);
    return res;
  }
  function ctypeGroupUncached(ct) {
    ct = String(ct || '').toLowerCase().split(';')[0].trim();
    if (!ct) return 'No content type (redirects, errors)';
    if (ct === 'text/html' || ct === 'application/xhtml+xml') return 'HTML';
    if (ct === 'application/json' || /\+json$/.test(ct)) return 'JSON';
    if (ct.indexOf('image/') === 0) return 'Images';
    if (ct === 'text/css') return 'CSS';
    if (/javascript|ecmascript/.test(ct)) return 'JavaScript';
    if (ct.indexOf('font/') === 0 || /woff|opentype|truetype/.test(ct)) return 'Fonts';
    if (ct.indexOf('video/') === 0 || ct.indexOf('audio/') === 0) return 'Video and audio';
    if (ct === 'application/pdf') return 'PDF';
    return 'Other';
  }
  var STATIC_GROUPS = { Images: 1, CSS: 1, JavaScript: 1, Fonts: 1, 'Video and audio': 1 };
  function parseTs(v) {
    if (typeof v === 'number') return v < 1e12 ? v * 1000 : v;
    var m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?\s*(Z|[+-]\d{2}:?\d{2})?$/);
    if (!m) return NaN;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], m[7] ? Math.round(+('0.' + m[7]) * 1000) : 0);
    if (m[8] && m[8] !== 'Z') { var s = m[8].charAt(0) === '-' ? -1 : 1, d = m[8].replace(/[^0-9]/g, ''); t -= s * ((+d.slice(0, 2)) * 60 + (+d.slice(2, 4))) * 60000; }
    return t;
  }
  function splitUrl(u) {
    u = String(u || '');
    var i = u.indexOf('?'), path = i < 0 ? u : u.slice(0, i), query = i < 0 ? '' : u.slice(i + 1);
    var h = query.indexOf('#'); if (h > -1) query = query.slice(0, h);
    return { path: path || '/', query: query };
  }
  function queryKeys(q) {
    if (!q) return [];
    var out = [];
    q.split('&').forEach(function (p) { if (!p) return; var k = p.split('=')[0]; try { k = decodeURIComponent(k); } catch (e) { /* keep raw */ } if (k && out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  function groupPath(path, depth) {
    var segs = path.split('/').filter(Boolean);
    if (!segs.length) return '/';
    return '/' + segs.slice(0, depth).join('/') + (segs.length > depth ? '/*' : '');
  }
  function maskIp(ip, on) {
    if (!on || !ip) return ip || '';
    if (ip.indexOf(':') > -1) return ip.split(':').slice(0, 3).join(':') + ':****';
    var p = ip.split('.'); return p.length === 4 ? p[0] + '.' + p[1] + '.' + p[2] + '.xxx' : ip;
  }
  function bump(map, key, init, cap) {
    var v = map.get(key);
    if (!v) { if (map.size >= cap) return null; v = init(); map.set(key, v); }
    return v;
  }
  function topN(map, n, sortKey, filter) {
    var arr = []; map.forEach(function (v, k) { if (!filter || filter(v, k)) arr.push([k, v]); });
    arr.sort(function (a, b) { return b[1][sortKey] - a[1][sortKey] || (a[0] < b[0] ? -1 : 1); });
    return arr.slice(0, n);
  }
  function pct(a, b) { return b ? Math.round(1000 * a / b) / 10 : 0; }
  function percentile(sorted, p) { if (!sorted.length) return null; var i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p / 100 * sorted.length) - 1)); return sorted[i]; }

  /* ---------- line parsing ---------- */
  function extract(obj) {
    if (!obj || typeof obj !== 'object') return null;
    if ('url' in obj && ('cache' in obj || 'status' in obj)) return obj;
    if (obj.event && typeof obj.event === 'object') return extract(obj.event);
    if (typeof obj.event === 'string') { try { return extract(JSON.parse(obj.event)); } catch (e) { return null; } }
    if (typeof obj.message === 'string' && obj.message.indexOf('{') > -1) { try { return extract(JSON.parse(obj.message.slice(obj.message.indexOf('{')))); } catch (e) { return null; } }
    if (obj.message && typeof obj.message === 'object') return extract(obj.message);
    if (obj.log && typeof obj.log === 'string') { try { return extract(JSON.parse(obj.log)); } catch (e) { return null; } }
    if (obj.data && typeof obj.data === 'object') return extract(obj.data);
    return null;
  }
  function parseLine(line) {
    var i = line.indexOf('{'); if (i < 0) return null;
    try { return extract(JSON.parse(i ? line.slice(i) : line)); } catch (e) { return null; }
  }

  /* ---------- the analyser ---------- */
  function Analyser(opts) {
    this.o = Object.assign({ depth: 3, stripQuery: true }, opts || {});
    this.n = 0; this.bad = 0; this.minTs = Infinity; this.maxTs = -Infinity;
    this.cache = { HIT: 0, MISS: 0, PASS: 0, OTHER: 0 };
    this.types = {}; this.status = { '1xx': 0, '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0, other: 0 };
    this.paths = new Map(); this.groups = new Map(); this.q = new Map(); this.qkeys = new Map();
    this.cats = {}; this.uas = new Map(); this.ips = new Map(); this.errs = new Map();
    this.ruleNames = new Map(); this.wafs = new Map(); this.actions = new Map(); this.ruleHits = 0;
    this.countries = new Map(); this.pops = new Map(); this.buckets = new Map();
    this.ttfbAll = []; this.ttfbHit = []; this.ttfbMiss = []; this.seen = 0;
    this.hasBotName = false; this.botNames = new Map(); this.capped = false; this.cr = { total: 0, wellKnown: 0 };
    this.seed = 12345;
  }
  Analyser.prototype._rand = function () { this.seed = (this.seed * 1664525 + 1013904223) % 4294967296; return this.seed / 4294967296; };
  Analyser.prototype._reserve = function (arr, v) {
    if (arr.length < RESERVOIR) arr.push(v);
    else { var j = Math.floor(this._rand() * (this.seen + 1)); if (j < RESERVOIR) arr[j] = v; }
  };
  Analyser.prototype.addLine = function (line) {
    if (!line) return;
    var r = parseLine(line);
    if (!r) { this.bad++; return; }
    this.add(r);
  };
  Analyser.prototype.add = function (r) {
    var o = this.o, st = Number(r.status), cache = String(r.cache || '').toUpperCase();
    this.n++; this.seen++;
    var ts = parseTs(r.timestamp);
    if (!isNaN(ts)) { if (ts < this.minTs) this.minTs = ts; if (ts > this.maxTs) this.maxTs = ts; var b = bump(this.buckets, Math.floor(ts / 3600000), function () { return { n: 0, uncached: 0, e5: 0 }; }, MAX_BUCKETS); if (b) { b.n++; if (cache !== 'HIT') b.uncached++; if (st >= 500) b.e5++; } }
    var c = cache === 'HIT' || cache === 'MISS' || cache === 'PASS' ? cache : 'OTHER'; this.cache[c]++;
    var g = ctypeGroup(r.res_ctype), t = this.types[g] || (this.types[g] = { n: 0, HIT: 0, MISS: 0, PASS: 0, OTHER: 0 }); t.n++; t[c]++;
    var sc = st >= 100 && st < 200 ? '1xx' : st < 300 ? '2xx' : st < 400 ? '3xx' : st < 500 ? '4xx' : st < 600 ? '5xx' : 'other'; if (isNaN(st)) sc = 'other'; this.status[sc]++;
    var u = splitUrl(r.url), uncached = c !== 'HIT', pk = o.stripQuery ? u.path : String(r.url || '');
    var pr = bump(this.paths, pk, function () { return { n: 0, HIT: 0, MISS: 0, PASS: 0, OTHER: 0, type: g, e4: 0, e5: 0 }; }, MAX_KEYS);
    if (pr) { pr.n++; pr[c]++; if (st >= 400 && st < 500) pr.e4++; else if (st >= 500) pr.e5++; } else this.capped = true;
    var gr = bump(this.groups, groupPath(u.path, o.depth), function () { return { n: 0, HIT: 0, MISS: 0, PASS: 0, OTHER: 0 }; }, MAX_KEYS);
    if (gr) { gr.n++; gr[c]++; }
    if (u.query) {
      var qb = bump(this.q, u.path, function () { return { n: 0, uncached: 0, variants: new Set() }; }, MAX_QUERY_BASES);
      if (qb) { qb.n++; if (uncached) qb.uncached++; if (qb.variants.size < MAX_VARIANTS) qb.variants.add(u.query); }
      queryKeys(u.query).forEach(function (k) { var kb = bump(this.qkeys, k, function () { return { n: 0, uncached: 0 }; }, 20000); if (kb) { kb.n++; if (uncached) kb.uncached++; } }, this);
    }
    if (st >= 400) { var e = bump(this.errs, st + ' ' + u.path, function () { return { n: 0, status: st }; }, 50000); if (e) e.n++; }
    // bots
    var ua = r.req_ua, cl = classifyUa(ua), cat = cl.cat, bn = r.bot_name;
    if ('bot_name' in r) this.hasBotName = true;
    if (bn) { var bnb = bump(this.botNames, String(bn), function () { return { n: 0, miss: 0 }; }, 5000); if (bnb) { bnb.n++; if (uncached) bnb.miss++; } if (cat === CAT_HUMAN || cat === CAT_UNK) cat = 'Identified by Fastly (bot_name)'; }
    var cb = this.cats[cat] || (this.cats[cat] = { n: 0, HIT: 0, MISS: 0, PASS: 0, OTHER: 0, html: 0 }); cb.n++; cb[c]++; if (g === 'HTML') cb.html++;
    if (g === 'HTML' || g === 'JSON') { this.cr.total++; if (WELL_KNOWN[cl.cat]) this.cr.wellKnown++; }
    var ub = bump(this.uas, String(ua || '(none)').slice(0, 300), function () { return { n: 0, cat: cat }; }, MAX_KEYS); if (ub) ub.n++;
    var ip = r.cli_ip; if (ip) { var ib = bump(this.ips, ip, function () { return { n: 0, MISS: 0, PASS: 0, e4: 0, e5: 0, ua: String(ua || '(none)').slice(0, 160), cat: cat, urls: 0 }; }, MAX_KEYS); if (ib) { ib.n++; if (c === 'MISS') ib.MISS++; if (c === 'PASS') ib.PASS++; if (st >= 400 && st < 500) ib.e4++; else if (st >= 500) ib.e5++; } }
    // rules and waf
    if (r.rules) {
      this.ruleHits++;
      String(r.rules).split(',').forEach(function (p) {
        var i = p.indexOf('='), k = (i > -1 ? p.slice(0, i) : p).trim(), v = i > -1 ? p.slice(i + 1).trim() : '';
        var m = k === 'match' ? this.ruleNames : k === 'waf' ? this.wafs : k === 'action' ? this.actions : null, cap = k === 'match' ? 5000 : k === 'waf' ? 500 : 50;
        if (m) { var rb = bump(m, v, function () { return { n: 0 }; }, cap); if (rb) rb.n++; }
      }, this);
    }
    if (r.cli_country) { var cb2 = bump(this.countries, String(r.cli_country), function () { return { n: 0 }; }, 400); if (cb2) cb2.n++; }
    if (r.pop) { var pb = bump(this.pops, String(r.pop), function () { return { n: 0 }; }, 400); if (pb) pb.n++; }
    var tt = Number(r.ttfb); if (!isNaN(tt)) { this._reserve(this.ttfbAll, tt); this._reserve(c === 'HIT' ? this.ttfbHit : this.ttfbMiss, tt); }
  };

  Analyser.prototype.finish = function () {
    var self = this, n = this.n, o = this.o, f = [], uncachedAll = this.cache.MISS + this.cache.PASS;
    function sorted(a) { return a.slice().sort(function (x, y) { return x - y; }); }
    var all = sorted(this.ttfbAll), hit = sorted(this.ttfbHit), miss = sorted(this.ttfbMiss);
    var htmlT = this.types.HTML || { n: 0, HIT: 0, MISS: 0, PASS: 0 }, jsonT = this.types.JSON || { n: 0, HIT: 0, MISS: 0, PASS: 0 };
    var stat = { n: 0, HIT: 0 }; Object.keys(STATIC_GROUPS).forEach(function (k) { var t = self.types[k]; if (t) { stat.n += t.n; stat.HIT += t.HIT; } });
    var botTotals = 0, autoTotals = 0, unident = 0;
    Object.keys(this.cats).forEach(function (k) { if (k !== CAT_HUMAN) { botTotals += self.cats[k].n; } if (k !== CAT_HUMAN && k !== 'Uptime and monitoring') autoTotals += self.cats[k].n; });
    var unidentCats = [CAT_NOUA, CAT_OTHER_BOT, CAT_UNK, 'HTTP libraries and tools']; unidentCats.forEach(function (k) { if (self.cats[k]) unident += self.cats[k].n; });

    var uncachedPaths = topN(this.paths, 25, 'MISS', function (v) { return v.MISS + v.PASS > 0; }).map(function (e) { return { path: e[0], n: e[1].n, miss: e[1].MISS, pass: e[1].PASS, hitRatio: pct(e[1].HIT, e[1].n), type: e[1].type }; });
    uncachedPaths.sort(function (a, b) { return (b.miss + b.pass) - (a.miss + a.pass); });
    var queryBases = []; this.q.forEach(function (v, k) { if (v.variants.size >= 5) queryBases.push({ path: k, n: v.n, uncached: v.uncached, variants: v.variants.size, capped: v.variants.size >= MAX_VARIANTS }); });
    queryBases.sort(function (a, b) { return b.uncached - a.uncached; });
    var keys = topN(this.qkeys, 20, 'uncached').map(function (e) { return { key: e[0], n: e[1].n, uncached: e[1].uncached }; });
    var cats = Object.keys(this.cats).map(function (k) { var v = self.cats[k]; return { cat: k, n: v.n, share: pct(v.n, n), hitRatio: pct(v.HIT, v.n), html: v.html }; }).sort(function (a, b) { return b.n - a.n; });
    var topUas = topN(this.uas, 25, 'n', function (v) { return v.cat !== CAT_HUMAN; }).map(function (e) { return { ua: e[0], n: e[1].n, cat: e[1].cat }; });
    var heavy = topN(this.ips, 20, 'n').map(function (e) { var v = e[1]; return { ip: e[0], n: v.n, share: pct(v.n, n), uncachedShare: pct(v.MISS + v.PASS, v.n), e4: v.e4, e5: v.e5, ua: v.ua, cat: v.cat }; });
    var errs = topN(this.errs, 15, 'n').map(function (e) { return { path: e[0], n: e[1].n }; });
    var rules = topN(this.ruleNames, 20, 'n').map(function (e) { return { rule: e[0] || '(unnamed)', n: e[1].n }; });
    var wafs = topN(this.wafs, 20, 'n').map(function (e) { return { flag: e[0], n: e[1].n }; });
    var actions = topN(this.actions, 10, 'n').map(function (e) { return { action: e[0], n: e[1].n }; });
    var countries = topN(this.countries, 10, 'n').map(function (e) { return { code: e[0], n: e[1].n, share: pct(e[1].n, n) }; });
    var pops = topN(this.pops, 10, 'n').map(function (e) { return { code: e[0], n: e[1].n, share: pct(e[1].n, n) }; });
    var timeline = []; this.buckets.forEach(function (v, k) { timeline.push({ hour: new Date(k * 3600000).toISOString().slice(0, 13) + ':00Z', n: v.n, uncached: v.uncached, e5: v.e5 }); });
    timeline.sort(function (a, b) { return a.hour < b.hour ? -1 : 1; });
    var groups = topN(this.groups, 15, 'MISS').map(function (e) { return { group: e[0], n: e[1].n, miss: e[1].MISS, pass: e[1].PASS, hitRatio: pct(e[1].HIT, e[1].n) }; });

    var S = {
      lines: n, skipped: this.bad, capped: this.capped, from: isFinite(this.minTs) ? new Date(this.minTs).toISOString() : null, to: isFinite(this.maxTs) ? new Date(this.maxTs).toISOString() : null,
      cache: this.cache, hitRatio: pct(this.cache.HIT, n), cacheableHitRatio: pct(this.cache.HIT, this.cache.HIT + this.cache.MISS), passShare: pct(this.cache.PASS, n),
      types: Object.keys(this.types).map(function (k) { var t = self.types[k]; return { type: k, n: t.n, share: pct(t.n, n), hit: t.HIT, miss: t.MISS, pass: t.PASS, hitRatio: pct(t.HIT, t.n) }; }).sort(function (a, b) { return b.n - a.n; }),
      status: this.status, uncachedPaths: uncachedPaths, groups: groups, queryBases: queryBases.slice(0, 15), queryKeys: keys, cats: cats, topUas: topUas, heavy: heavy, errs: errs,
      rules: rules, wafs: wafs, actions: actions, ruleHits: this.ruleHits, countries: countries, pops: pops, timeline: timeline, hasBotName: this.hasBotName, botNames: topN(this.botNames, 15, 'n').map(function (e) { return { bot: e[0], n: e[1].n, miss: e[1].miss }; }),
      ttfb: { p50: percentile(all, 50), p95: percentile(all, 95), p99: percentile(all, 99), hitP95: percentile(hit, 95), missP95: percentile(miss, 95), sampled: this.ttfbAll.length < this.seen },
      contentRequests: { htmlJson: this.cr.total, wellKnownBots: this.cr.wellKnown, rest: this.cr.total - this.cr.wellKnown },
      botShare: pct(botTotals, n), unidentifiedShare: pct(unident, n), peakHour: timeline.length ? timeline.slice().sort(function (a, b) { return b.n - a.n; })[0] : null
    };

    // findings
    if (!n) f.push({ level: 'error', text: 'No CDN log entries were found.', detail: 'Expected JSON lines with url, cache and status fields, as downloaded from Cloud Manager or forwarded by log forwarding.' });
    if (this.bad) f.push({ level: this.bad > n ? 'error' : 'info', text: this.bad.toLocaleString('en-US') + ' line(s) could not be read as CDN log entries and were skipped.' });
    if (this.capped) f.push({ level: 'info', text: 'The log has more distinct URLs, clients or user agents than the in-browser limit, so the lowest-volume ones were not tracked individually. Totals are still complete.' });
    if (htmlT.n >= 100) {
      var hr = pct(htmlT.HIT, htmlT.n);
      if (hr < 50) f.push({ level: 'warn', text: 'HTML cache hit ratio is ' + hr + '% (' + htmlT.n.toLocaleString('en-US') + ' requests).', detail: 'Low for public pages. Look at the top uncached paths and query-string variants below, and at Cache-Control and Surrogate-Control from Dispatcher.' });
      else f.push({ level: 'ok', text: 'HTML cache hit ratio is ' + hr + '%.' });
      var hp = pct(htmlT.PASS, htmlT.n);
      if (hp >= 20) f.push({ level: 'warn', text: hp + '% of HTML requests are PASS (not cacheable at the CDN).', detail: 'PASS means the CDN did not try to cache it: private or no-store responses, cookies, POST requests or cache-control rules. Check what sets the headers for those URLs.' });
    }
    if (stat.n >= 100) { var sr = pct(stat.HIT, stat.n); f.push(sr < 90 ? { level: 'warn', text: 'Static assets (images, CSS, JavaScript, fonts) have a hit ratio of ' + sr + '%.', detail: 'These should be close to fully cached. Check versioned URLs, Cache-Control on clientlibs and image delivery, and query-string cache busters.' } : { level: 'ok', text: 'Static assets hit ratio is ' + sr + '%.' }); }
    if (queryBases.length && queryBases[0].uncached >= 50) f.push({ level: 'warn', text: queryBases.length + ' path(s) get five or more different query strings; the worst is ' + queryBases[0].path + ' with ' + queryBases[0].variants + (queryBases[0].capped ? '+' : '') + ' variants and ' + queryBases[0].uncached.toLocaleString('en-US') + ' uncached requests.', detail: 'Each distinct query string is its own cache entry. Parameters such as tracking IDs and cache-busters turn hits into misses. Strip the ones your pages do not use with a requestTransformations rule (see the generated cdn.yaml).' });
    if (n >= 100) {
      var wk = this.cr.total ? pct(this.cr.wellKnown, this.cr.total) : 0;
      if (S.botShare >= 20) f.push({ level: 'info', text: S.botShare + '% of requests come from clients that identify as bots, libraries or tools.', detail: 'Check the bot table. Well-known search engines and AI crawlers cost cache capacity and origin load, and Adobe says recognised ones are not billable content requests.' });
      if (S.unidentifiedShare >= 10) f.push({ level: 'warn', text: S.unidentifiedShare + '% of requests come from unclassified bots, HTTP libraries or missing user agents.', detail: 'Adobe states that automated traffic not on its well-known list counts as billable content requests. Find the heaviest clients below and decide what to rate-limit or block.' });
      if (S.contentRequests.htmlJson) f.push({ level: 'info', text: S.contentRequests.htmlJson.toLocaleString('en-US') + ' HTML and JSON responses in this log, ' + S.contentRequests.rest.toLocaleString('en-US') + ' of them from clients that are not well-known bots (' + (100 - wk).toFixed(1) + '%).', detail: 'This is the shape of what Adobe calls content requests, not an invoice. Use Adobe\'s definition and bot list to count exactly.' });
    }
    if (heavy.length && heavy[0].share >= 5 && n >= 1000) f.push({ level: 'warn', text: 'One client IP (' + heavy[0].ip + ') accounts for ' + heavy[0].share + '% of all requests.', detail: 'Corporate proxies and your own tools can look like this. Check the user agent and what it fetches before you block.' });
    var e5 = pct(this.status['5xx'], n), e4 = pct(this.status['4xx'], n);
    if (e5 >= 1) f.push({ level: 'error', text: '5xx responses are ' + e5 + '% of requests.', detail: 'Check the hours with errors in the timeline and the AEM and Dispatcher logs for the same period.' });
    if (e4 >= 10) f.push({ level: 'warn', text: '4xx responses are ' + e4 + '% of requests.', detail: 'Often scanners probing for admin paths, or broken links. Soft-404 pages returning 200 are a different problem and are not visible here.' });
    if (this.ruleHits) f.push({ level: 'info', text: this.ruleHits.toLocaleString('en-US') + ' request(s) matched a traffic filter rule or WAF flag.', detail: actions.length ? 'Actions seen: ' + actions.map(function (a) { return a.action + ' (' + a.n + ')'; }).join(', ') + '.' : '' });
    if (S.ttfb.missP95 != null && S.ttfb.missP95 > 1000) f.push({ level: 'warn', text: 'Origin-bound requests (MISS or PASS) have a 95th percentile time to first byte of ' + S.ttfb.missP95 + ' ms.', detail: 'Slow misses hurt people who hit uncached pages and crawlers alike. Look at the slowest paths in AEM request logs.' });
    if (n && !this.hasBotName) f.push({ level: 'info', text: 'These logs have no bot_name field.', detail: 'Adding bot classification to each log line makes the bot analysis much more accurate. The generated cdn.yaml includes the rule.' });
    S.findings = f;
    return S;
  };

  /* ---------- cdn.yaml suggestions ---------- */
  var yq = function (s) { return JSON.stringify(String(s)); };
  function buildYaml(S, opts) {
    opts = opts || {}; var out = {};
    if (!S.hasBotName) out.logging = ['kind: "CDN"', 'version: "1"', 'data:', '  requestTransformations:', '    rules:', '      - name: log-bot-and-network', '        when: "*"', '        actions:', '          - type: set', '            logProperty: bot_name', '            value: { reqProperty: botName }', '          - type: set', '            logProperty: cli_network', '            value: { reqProperty: clientAsName }'].join('\n') + '\n';
    var keep = (opts.keepParams || []).map(function (s) { return String(s).trim(); }).filter(Boolean).filter(function (s) { return /^[A-Za-z0-9_.\-]+$/.test(s); });
    if (keep.length) out.params = ['kind: "CDN"', 'version: "1"', 'data:', '  requestTransformations:', '    rules:', '      - name: keep-only-known-query-params', '        when: { reqProperty: path, like: "/content/*" }', '        actions:', '          - type: unset', '            queryParamDoesNotMatch: ' + yq('^(' + keep.map(function (k) { return k.replace(/[.]/g, '\\.'); }).join('|') + ')$')].join('\n') + '\n';
    // Adobe: limit is requests per second per CDN POP (10 to 10000); window 1, 10 or 60; penalty 60 to 3600; count all, fetches or errors
    var blank = function (v) { return v == null || String(v).trim() === ''; };
    var warnings = [], limit = blank(opts.limit) ? 100 : Number(opts.limit), win = blank(opts.window) ? 10 : Number(opts.window), pen = blank(opts.penalty) ? 300 : Number(opts.penalty), count = blank(opts.count) ? 'fetches' : String(opts.count);
    if (!Number.isFinite(limit) || limit < 10 || limit > 10000) { warnings.push('Rate limit must be between 10 and 10,000 requests per second per CDN POP, so 100 was used.'); limit = 100; }
    limit = Math.round(limit);
    if ([1, 10, 60].indexOf(win) < 0) { warnings.push('The window must be 1, 10 or 60 seconds, so 10 was used.'); win = 10; }
    if (!Number.isFinite(pen) || pen < 60 || pen > 3600) { warnings.push('The penalty must be between 60 and 3600 seconds, so 300 was used.'); pen = 300; }
    pen = Math.round(pen);
    if (['all', 'fetches', 'errors'].indexOf(count) < 0) { warnings.push('Count must be all, fetches or errors, so fetches was used.'); count = 'fetches'; }
    out.warnings = warnings;
    if (S.heavy && S.heavy.length) out.rate = ['kind: "CDN"', 'version: "1"', 'data:', '  trafficFilters:', '    rules:', '      - name: rate-limit-unidentified-clients', '        when:', '          allOf:', '            - { reqProperty: tier, equals: publish }', '            - { reqProperty: botName, exists: false }', '        rateLimit:', '          limit: ' + limit, '          window: ' + win, '          penalty: ' + pen, '          count: ' + count, '          groupBy:', '            - reqProperty: clientIp', '        action: log'].join('\n') + '\n';
    return out;
  }

  /* ---------- synthetic sample ---------- */
  function sample(count) {
    var seed = 20261201, rnd = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }, pick = function (a) { return a[Math.floor(rnd() * a.length)]; };
    var browsers = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Gecko/20100101 Firefox/127.0'];
    var bots = ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (compatible; bingbot/2.0)', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.1; +https://openai.com/gptbot)', 'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)', 'Mozilla/5.0 (compatible; PerplexityBot/1.0)', 'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)'];
    var libs = ['python-requests/2.31.0', 'curl/8.4.0', 'Go-http-client/1.1', '', 'Mozilla/5.0 (compatible; DataHarvest/2.0)'];
    var pages = ['/content/northwind/en/home.html', '/content/northwind/en/products.html', '/content/northwind/en/about.html', '/content/northwind/en/blog/post-1.html', '/content/northwind/en/blog/post-2.html', '/content/northwind/en/contact.html'];
    var out = [], t0 = Date.UTC(2026, 10, 25, 0, 0, 0), ips = []; for (var i = 0; i < 400; i++) ips.push('203.0.' + Math.floor(rnd() * 255) + '.' + (1 + Math.floor(rnd() * 253)));
    var heavyIp = '198.51.100.77';
    for (var k = 0; k < count; k++) {
      var r = rnd(), ua, ip = pick(ips), path, ctype = 'text/html; charset=utf-8', cache, status = 200, rules = '';
      if (r < 0.08) { ua = pick(bots); }
      else if (r < 0.13) { ua = pick(libs); if (rnd() < 0.7) ip = heavyIp; }
      else ua = pick(browsers);
      var kind = rnd();
      if (kind < 0.35) { path = pick(pages); cache = rnd() < 0.55 ? 'HIT' : rnd() < 0.8 ? 'MISS' : 'PASS'; }
      else if (kind < 0.50) { path = '/content/northwind/en/search.html?q=' + pick(['shoes', 'boots', 'tent', 'stove']) + '&utm_source=' + pick(['mail', 'ads', 'social']) + '&_=' + (1700000000 + Math.floor(rnd() * 100000)); cache = rnd() < 0.1 ? 'HIT' : 'MISS'; }
      else if (kind < 0.60) { path = '/graphql/execute.json/northwind/articles;limit=' + (1 + Math.floor(rnd() * 3)); ctype = 'application/json'; cache = rnd() < 0.8 ? 'HIT' : 'MISS'; }
      else if (kind < 0.85) { path = '/etc.clientlibs/northwind/clientlibs/main.lc-' + (rnd() < 0.5 ? 'a1b2' : 'c3d4') + '-lc.min.' + (rnd() < 0.5 ? 'css' : 'js'); ctype = path.slice(-3) === 'css' ? 'text/css' : 'application/javascript'; cache = rnd() < 0.97 ? 'HIT' : 'MISS'; }
      else if (kind < 0.97) { path = '/content/dam/northwind/img-' + Math.floor(rnd() * 60) + '.jpg'; ctype = 'image/jpeg'; cache = rnd() < 0.88 ? 'HIT' : 'MISS'; }
      else { path = pick(['/wp-login.php', '/.env', '/system/console', '/admin']); ctype = ''; status = 404; cache = 'PASS'; if (rnd() < 0.7) rules = 'match=block-scanners,waf=SQLI,action=blocked'; if (rules) status = 403; }
      if (rnd() < 0.004) status = 503;
      out.push(JSON.stringify({ timestamp: new Date(t0 + Math.floor(rnd() * 86400000 * 2)).toISOString().replace(/\.\d+Z$/, '+0000'), ttfb: cache === 'HIT' ? 5 + Math.floor(rnd() * 25) : 120 + Math.floor(rnd() * (rnd() < 0.1 ? 3000 : 600)), cli_ip: ip, cli_country: pick(['GB', 'GB', 'IN', 'US', 'DE', 'FR']), rid: Math.floor(rnd() * 4294967296).toString(16), req_ua: ua, host: 'www.northwind.example', url: path, method: 'GET', res_ctype: ctype, cache: cache, status: status, res_age: cache === 'HIT' ? Math.floor(rnd() * 600) : 0, pop: pick(['LON', 'BOM', 'FRA', 'IAD']), rules: rules }));
    }
    return out.join('\n');
  }

  var api = { Analyser: Analyser, classifyUa: classifyUa, parseLine: parseLine, parseTs: parseTs, ctypeGroup: ctypeGroup, buildYaml: buildYaml, sample: sample, maskIp: maskIp, BOTS: BOTS, groupPath: groupPath, splitUrl: splitUrl, queryKeys: queryKeys };
  root.KJCdnLog = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
