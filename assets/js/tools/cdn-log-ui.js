/* AEM as a Cloud Service CDN log analyser: interface. Reads files in chunks (and .gz when the browser supports it), so large logs do not freeze the tab.
   Needs kit.js, aem-kit.js and cdn-log.js. Nothing is uploaded. */
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;

  var CHUNK = 4 * 1024 * 1024;
  var tick = function () { return new Promise(function (r) { setTimeout(r, 0); }); };

  function init() {
    var form = document.getElementById('clForm'); if (!form) return;
    var h = root.KJTools.h, L = root.KJCdnLog, el = form.elements;
    var out = document.getElementById('clOut'), prog = document.getElementById('clProg'), status = document.getElementById('clStatus'), cancelBtn = document.getElementById('clCancel');
    var cancelled = false, running = false, S = null, readError = '';

    /* ---------- botlist panel ---------- */
    var botBox = document.getElementById('clBots');
    botBox.appendChild(h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' },
      h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Category' }), h('th', { scope: 'col', text: 'User-agent tokens matched (case-insensitive)' }))),
      h('tbody', null, L.BOTS.map(function (b) { return h('tr', null, h('th', { scope: 'row', text: b.cat }), h('td', null, h('code', { text: b.tokens.join(', ') }))); })))));

    /* ---------- reading ---------- */
    async function feedText(a, text, state) {
      var start = 0, n = text.length, count = 0;
      while (start < n) {
        var nl = text.indexOf('\n', start); if (nl < 0) { state.rest = text.slice(start); return; }
        var line = text.slice(start, nl); start = nl + 1;
        if (line.charCodeAt(line.length - 1) === 13) line = line.slice(0, -1);
        a.addLine(line);
        if (++count % 25000 === 0) { status.textContent = a.n.toLocaleString('en-US') + ' lines read...'; await tick(); if (cancelled) return; }
      }
      state.rest = '';
    }
    async function readBlobText(file, a, state, onBytes) {
      var dec = new TextDecoder('utf-8');
      for (var off = 0; off < file.size; off += CHUNK) {
        var buf = await file.slice(off, Math.min(file.size, off + CHUNK)).arrayBuffer();
        var txt = (state.rest || '') + dec.decode(buf, { stream: true });
        await feedText(a, txt, state); if (cancelled) return;
        onBytes(Math.min(file.size, off + CHUNK));
        await tick();
      }
      var tail = (state.rest || '') + dec.decode(); state.rest = '';
      if (tail.trim()) a.addLine(tail);
    }
    async function readGz(file, a, state) {
      var reader = file.stream().pipeThrough(new DecompressionStream('gzip')).pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        var r = await reader.read(); if (r.done) break;
        await feedText(a, (state.rest || '') + r.value, state); if (cancelled) { reader.cancel(); return; }
      }
      if ((state.rest || '').trim()) a.addLine(state.rest);
    }
    async function readFile(file, a, onPct) {
      var state = { rest: '' };
      if (/\.gz$/i.test(file.name) || /\.gzip$/i.test(file.name)) {
        if (typeof DecompressionStream === 'undefined') throw new Error(file.name + ' is compressed, and this browser cannot decompress .gz files here. Unzip it first (gunzip) and choose the .log file.');
        await readGz(file, a, state); return;
      }
      var head = await file.slice(0, 4096).text();
      if (/^\s*\[/.test(head)) {          // a JSON array file
        if (file.size > 150 * 1024 * 1024) throw new Error(file.name + ' is a single JSON array over 150 MB. Convert it to one JSON object per line first.');
        var arr; try { arr = JSON.parse(await file.text()); } catch (e) { throw new Error(file.name + ' looks like a JSON array but is not valid JSON.'); }
        for (var i = 0; i < arr.length; i++) { var o = arr[i]; if (o && typeof o === 'object') a.addLine(JSON.stringify(o)); if (i % 25000 === 0) { await tick(); if (cancelled) return; } }
        return;
      }
      await readBlobText(file, a, state, function (b) { onPct(Math.round(100 * b / file.size)); });
    }

    async function analyse(texts, files) {
      if (running) return; running = true; cancelled = false;
      out.hidden = false; out.textContent = ''; readError = ''; cancelBtn.hidden = false; prog.hidden = false; prog.value = 0; status.textContent = 'Starting...';
      var a = new L.Analyser({ depth: Number(el.clDepth.value) || 3, stripQuery: el.clStrip.checked });
      var t0 = Date.now();
      try {
        for (var i = 0; i < files.length; i++) {
          status.textContent = 'Reading ' + files[i].name + ' (' + (i + 1) + ' of ' + files.length + ')...';
          await readFile(files[i], a, function (p) { prog.value = Math.min(100, (i * 100 + p) / files.length); });
          if (cancelled) break;
        }
        if (!cancelled && texts) { var st = { rest: '' }; await feedText(a, texts + '\n', st); }
      } catch (e) { readError = e && e.message ? e.message : String(e); }
      running = false; cancelBtn.hidden = true; prog.hidden = true;
      if (cancelled) { status.textContent = 'Cancelled after ' + a.n.toLocaleString('en-US') + ' lines. Showing what was read.'; } else status.textContent = 'Read ' + a.n.toLocaleString('en-US') + ' lines in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s.';
      S = a.finish(); render();
    }

    /* ---------- rendering ---------- */
    var fmt = function (v) { return Number(v).toLocaleString('en-US'); };
    function table(head, rows, caption) {
      return h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' }, caption ? h('caption', { class: 'muted', text: caption }) : null,
        h('thead', null, h('tr', null, head.map(function (t) { return h('th', { scope: 'col', text: t }); }))), h('tbody', null, rows)));
    }
    function bar(p) { return h('span', { 'aria-hidden': 'true', text: '\u2588'.repeat(Math.max(0, Math.round(p / 5))) }); }
    function sec(title, node, note) { out.appendChild(h('h3', { text: title })); if (note) out.appendChild(h('p', { class: 'muted', text: note })); out.appendChild(node); }
    function render() {
      if (!S) return;
      out.textContent = '';
      if (readError) out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: readError }));
      var mask = el.clMask.checked, ip = function (v) { return L.maskIp(v, mask); };
      out.appendChild(h('div', { class: 'me-tiles' },
        KJA.stat('Requests', fmt(S.lines)), KJA.stat('Hit ratio', S.hitRatio + '%', S.hitRatio >= 80 ? 'good' : S.hitRatio >= 50 ? 'mid' : 'bad'),
        KJA.stat('Bots and tools', S.botShare + '%'), KJA.stat('Rule matches', fmt(S.ruleHits)), KJA.stat('p95 time to first byte', S.ttfb.p95 == null ? '-' : S.ttfb.p95 + ' ms')));
      if (S.from) out.appendChild(h('p', { class: 'muted', text: 'From ' + S.from.replace('T', ' ').slice(0, 19) + ' to ' + S.to.replace('T', ' ').slice(0, 19) + ' UTC.' + (S.ttfb.sampled ? ' Time to first byte percentiles use a 100,000-entry sample.' : '') }));
      out.appendChild(h('h3', { text: 'Findings' })); out.appendChild(KJA.findings(S.findings));

      sec('Cache by content type', table(['Type', 'Requests', 'Share', 'HIT', 'MISS', 'PASS', 'Hit ratio'], S.types.map(function (t) { return h('tr', null, h('th', { scope: 'row', text: t.type }), h('td', { text: fmt(t.n) }), h('td', { text: t.share + '%' }), h('td', { text: fmt(t.hit) }), h('td', { text: fmt(t.miss) }), h('td', { text: fmt(t.pass) }), h('td', null, t.hitRatio + '% ', bar(t.hitRatio))); })),
        'MISS: the CDN looked and had to fetch from the origin. PASS: the CDN did not try to cache it (private, no-store, POST, cache rules).');
      if (S.uncachedPaths.length) sec('Top uncached paths', table(['Path', 'Type', 'Requests', 'MISS', 'PASS', 'Hit ratio'], S.uncachedPaths.map(function (p) { return h('tr', null, h('th', { scope: 'row' }, h('code', { text: p.path })), h('td', { text: p.type }), h('td', { text: fmt(p.n) }), h('td', { text: fmt(p.miss) }), h('td', { text: fmt(p.pass) }), h('td', { text: p.hitRatio + '%' })); })), el.clStrip.checked ? 'Query strings are removed so variants of one page group together.' : 'Each full URL, including its query string, is counted separately.');
      if (S.groups.length) sec('Uncached requests by path group', table(['Group', 'Requests', 'MISS', 'PASS', 'Hit ratio'], S.groups.map(function (g) { return h('tr', null, h('th', { scope: 'row' }, h('code', { text: g.group })), h('td', { text: fmt(g.n) }), h('td', { text: fmt(g.miss) }), h('td', { text: fmt(g.pass) }), h('td', { text: g.hitRatio + '%' })); })));
      if (S.queryBases.length) {
        sec('Paths with many query-string variants', table(['Path', 'Requests', 'Uncached', 'Distinct query strings'], S.queryBases.map(function (q) { return h('tr', null, h('th', { scope: 'row' }, h('code', { text: q.path })), h('td', { text: fmt(q.n) }), h('td', { text: fmt(q.uncached) }), h('td', { text: q.variants + (q.capped ? '+' : '') })); })), 'Every distinct query string is a separate cache entry.');
        sec('Query parameters by uncached requests', table(['Parameter', 'Requests', 'Uncached'], S.queryKeys.map(function (k) { return h('tr', null, h('th', { scope: 'row' }, h('code', { text: k.key })), h('td', { text: fmt(k.n) }), h('td', { text: fmt(k.uncached) })); })));
      }
      sec('Who is calling: bot categories', table(['Category', 'Requests', 'Share', 'Hit ratio', 'HTML requests'], S.cats.map(function (c) { return h('tr', null, h('th', { scope: 'row', text: c.cat }), h('td', { text: fmt(c.n) }), h('td', { text: c.share + '%' }), h('td', { text: c.hitRatio + '%' }), h('td', { text: fmt(c.html) })); })),
        'Classified from the user-agent header. A user agent can be faked, so treat this as a guide. Content request shape: ' + fmt(S.contentRequests.htmlJson) + ' HTML and JSON responses, of which ' + fmt(S.contentRequests.wellKnownBots) + ' come from well-known search and AI bots (the ones Adobe says are excluded). That is not an invoice: use Adobe\'s definition and list.');
      if (S.botNames.length) sec('Fastly bot_name values', table(['bot_name', 'Requests', 'Uncached'], S.botNames.map(function (b) { return h('tr', null, h('th', { scope: 'row', text: b.bot }), h('td', { text: fmt(b.n) }), h('td', { text: fmt(b.miss) })); })));
      if (S.topUas.length) sec('Top non-browser user agents', table(['User agent', 'Category', 'Requests'], S.topUas.map(function (u) { return h('tr', null, h('td', null, h('code', { text: u.ua })), h('td', { text: u.cat }), h('td', { text: fmt(u.n) })); })));
      if (S.heavy.length) sec('Heaviest clients', table(['Client IP', 'Requests', 'Share', 'Uncached', '4xx', '5xx', 'First user agent seen'], S.heavy.map(function (c) { return h('tr', null, h('th', { scope: 'row' }, h('code', { text: ip(c.ip) })), h('td', { text: fmt(c.n) }), h('td', { text: c.share + '%' }), h('td', { text: c.uncachedShare + '%' }), h('td', { text: fmt(c.e4) }), h('td', { text: fmt(c.e5) }), h('td', null, h('code', { text: c.ua }))); })), mask ? 'IP addresses are masked in this view. Untick the option above to show them.' : 'Real client IP addresses are shown. Take care when sharing screenshots.');
      sec('Status codes', table(['Class', 'Requests', 'Share'], Object.keys(S.status).filter(function (k) { return S.status[k]; }).map(function (k) { return h('tr', null, h('th', { scope: 'row', text: k }), h('td', { text: fmt(S.status[k]) }), h('td', { text: (Math.round(1000 * S.status[k] / S.lines) / 10) + '%' })); })));
      if (S.errs.length) sec('Top 4xx and 5xx URLs', table(['Status and path', 'Requests'], S.errs.map(function (e) { return h('tr', null, h('th', { scope: 'row' }, h('code', { text: e.path })), h('td', { text: fmt(e.n) })); })));
      if (S.ruleHits) {
        sec('Traffic filter rules and WAF flags', h('div', null,
          S.rules.length ? table(['Rule', 'Matches'], S.rules.map(function (r) { return h('tr', null, h('th', { scope: 'row', text: r.rule }), h('td', { text: fmt(r.n) })); })) : null,
          S.wafs.length ? table(['WAF flag', 'Matches'], S.wafs.map(function (r) { return h('tr', null, h('th', { scope: 'row', text: r.flag }), h('td', { text: fmt(r.n) })); })) : null,
          S.actions.length ? table(['Action', 'Matches'], S.actions.map(function (r) { return h('tr', null, h('th', { scope: 'row', text: r.action }), h('td', { text: fmt(r.n) })); })) : null));
      }
      if (S.countries.length) sec('Countries and points of presence', h('div', null,
        table(['Country', 'Requests', 'Share'], S.countries.map(function (c) { return h('tr', null, h('th', { scope: 'row', text: c.code }), h('td', { text: fmt(c.n) }), h('td', { text: c.share + '%' })); })),
        S.pops.length ? table(['POP', 'Requests', 'Share'], S.pops.map(function (c) { return h('tr', null, h('th', { scope: 'row', text: c.code }), h('td', { text: fmt(c.n) }), h('td', { text: c.share + '%' })); })) : null));
      if (S.timeline.length > 1) {
        var maxN = S.timeline.reduce(function (m, t) { return Math.max(m, t.n); }, 1);
        sec('Requests per hour (UTC)', table(['Hour', 'Requests', 'Uncached', '5xx', ''], S.timeline.slice(-72).map(function (t) { return h('tr', null, h('th', { scope: 'row', text: t.hour.replace('T', ' ') }), h('td', { text: fmt(t.n) }), h('td', { text: fmt(t.uncached) }), h('td', { text: fmt(t.e5) }), h('td', null, bar(100 * t.n / maxN))); })), S.timeline.length > 72 ? 'The last 72 hours are shown.' : '');
      }

      var y = L.buildYaml(S, { keepParams: (el.clKeep.value || '').split(','), limit: el.clLimit.value, window: el.clWindow.value, penalty: el.clPenalty.value, count: el.clCount.value });
      if (y.warnings && y.warnings.length && S.heavy.length) out.appendChild(KJA.findings(y.warnings.map(function (w) { return { level: 'warn', text: w }; })));
      out.appendChild(h('h3', { text: 'Suggested cdn.yaml' }));
      out.appendChild(h('p', { class: 'muted', text: 'Starting points, not finished policy. Rules run in the order described in Adobe\'s documentation, and the rate-limit rule starts in log mode so you can check the CDN log before you block. Merge with your existing cdn.yaml instead of deploying separate files with the same section.' }));
      var any = false;
      if (y.logging) { any = true; out.appendChild(KJA.codeBlock('Log the bot name and network on every request', y.logging, 'cdn-log-bot-properties.yaml', 'Adds bot_name and cli_network to each CDN log line, so the next analysis is more accurate.')); }
      if (y.params) { any = true; out.appendChild(KJA.codeBlock('Keep only the query parameters you use', y.params, 'cdn-keep-query-params.yaml', 'Removes every other query parameter before the cache lookup, so tracking IDs and cache-busters stop creating new cache entries. Check that no component relies on a parameter you remove.')); }
      else if (S.queryKeys.length) out.appendChild(h('p', { class: 'muted', text: 'To generate a rule that keeps only the query parameters your pages use, type them (comma separated) in "Query parameters to keep" above.' }));
      if (y.rate) { any = true; out.appendChild(KJA.codeBlock('Rate-limit unidentified clients (log mode)', y.rate, 'cdn-rate-limit.yaml', 'The limit is requests per second per CDN POP, averaged over the window. Choose it from your logs: set it comfortably above the busiest legitimate client. Switch the action to block only after you have checked what it would catch.')); }
      if (!any) out.appendChild(h('p', { text: 'No rule suggestions for this log.' }));
      out.appendChild(h('div', { class: 'kt-row' }, h('button', { type: 'button', class: 'btn ghost pc-sm', text: 'Download summary (JSON)', onclick: function () {
        var copy = JSON.parse(JSON.stringify(S)); if (mask) copy.heavy.forEach(function (c) { c.ip = ip(c.ip); }); KJA.download(JSON.stringify(copy, null, 2), 'cdn-log-summary.json', 'application/json');
      } })));
    }

    /* ---------- events ---------- */
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var files = Array.prototype.slice.call(el.clFiles.files || []), text = el.clText.value;
      if (!files.length && !text.trim()) { out.hidden = false; out.textContent = ''; out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'Choose one or more CDN log files, or paste some log lines.' })); return; }
      analyse(text.trim() ? text : '', files);
    });
    document.getElementById('clSample').addEventListener('click', function () { el.clText.value = ''; el.clFiles.value = ''; analyse(L.sample(20000), []); });
    cancelBtn.addEventListener('click', function () { cancelled = true; });
    ['clMask', 'clStrip', 'clKeep', 'clLimit', 'clWindow', 'clPenalty', 'clCount'].forEach(function (id) {
      el[id].addEventListener('change', function () { if (!S) return; if (id === 'clStrip') { status.textContent = 'Run the analysis again to apply this option.'; return; } render(); });
    });
    var drop = document.getElementById('clDrop');
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); }); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) { try { el.clFiles.files = e.dataTransfer.files; } catch (x) { /* some browsers block assignment */ } } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
