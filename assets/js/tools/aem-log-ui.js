/* AEM log analyser: interface. Reads files in chunks (and .gz when the browser supports it). Needs kit.js, aem-kit.js and aem-log.js. Nothing is uploaded. */
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;

  var CHUNK = 4 * 1024 * 1024;
  var tick = function () { return new Promise(function (r) { setTimeout(r, 0); }); };
  var NAMES = { java: 'AEM Java log (error.log)', request: 'AEM HTTP request log', access: 'HTTP access log (AEM or Apache)', dispatcher: 'Dispatcher log', httpderror: 'Apache HTTPD error log' };

  function init() {
    var form = document.getElementById('alForm'); if (!form) return;
    var h = root.KJTools.h, L = root.KJAemLog, el = form.elements;
    var out = document.getElementById('alOut'), prog = document.getElementById('alProg'), status = document.getElementById('alStatus'), cancelBtn = document.getElementById('alCancel');
    var cancelled = false, running = false, S = null, readError = '';

    var patBox = document.getElementById('alPatterns');
    patBox.appendChild(h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' },
      h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Pattern' }), h('th', { scope: 'col', text: 'What it means' }))),
      h('tbody', null, L.PATTERNS.map(function (p) { return h('tr', null, h('th', { scope: 'row', text: p.title }), h('td', { text: p.advice })); })))));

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
        await feedText(a, (state.rest || '') + dec.decode(buf, { stream: true }), state); if (cancelled) return;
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
      if (/\.(gz|gzip)$/i.test(file.name)) {
        if (typeof DecompressionStream === 'undefined') throw new Error(file.name + ' is compressed, and this browser cannot decompress .gz files here. Unzip it first (gunzip) and choose the .log file.');
        await readGz(file, a, state); return;
      }
      await readBlobText(file, a, state, function (b) { onPct(Math.round(100 * b / file.size)); });
    }

    async function analyse(texts, files) {
      if (running) return; running = true; cancelled = false;
      out.hidden = false; out.textContent = ''; readError = ''; cancelBtn.hidden = false; prog.hidden = false; prog.value = 0; status.textContent = 'Starting...';
      var a = new L.Analyser({ depth: Number(el.alDepth.value) || 3, stripQuery: el.alStrip.checked });
      try {
        for (var i = 0; i < files.length; i++) {
          status.textContent = 'Reading ' + files[i].name + ' (' + (i + 1) + ' of ' + files.length + ')...';
          await readFile(files[i], a, function (p) { prog.value = Math.min(100, (i * 100 + p) / files.length); });
          if (cancelled) break;
        }
        if (!cancelled && texts) { var st = { rest: '' }; await feedText(a, texts + '\n', st); }
      } catch (e) { readError = e && e.message ? e.message : String(e); }
      running = false; cancelBtn.hidden = true; prog.hidden = true;
      status.textContent = cancelled ? 'Cancelled after ' + a.n.toLocaleString('en-US') + ' lines. Showing what was read.' : 'Read ' + a.n.toLocaleString('en-US') + ' lines.';
      S = a.finish(); render();
    }

    var fmt = function (v) { return Number(v).toLocaleString('en-US'); };
    var ms = function (v) { return v == null ? '-' : v >= 1000 ? (Math.round(v / 10) / 100) + ' s' : Math.round(v) + ' ms'; };
    function table(head, rows, caption) {
      return h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' }, caption ? h('caption', { class: 'muted', text: caption }) : null,
        h('thead', null, h('tr', null, head.map(function (t) { return h('th', { scope: 'col', text: t }); }))), h('tbody', null, rows)));
    }
    function sec(title, node, note) { out.appendChild(h('h3', { text: title })); if (note) out.appendChild(h('p', { class: 'muted', text: note })); out.appendChild(node); }
    function kv(obj) { return Object.keys(obj).sort(function (a, b) { return obj[b] - obj[a]; }); }
    function bar(n, max) { return h('span', { 'aria-hidden': 'true', text: '\u2588'.repeat(max ? Math.max(n ? 1 : 0, Math.round(20 * n / max)) : 0) }); }
    function code(t) { return h('code', { text: t }); }
    function when(ts, width) { var d = new Date(ts); return d.toISOString().replace('T', ' ').slice(width >= 1440 ? 0 : 0, width >= 1440 ? 10 : 16); }

    function render() {
      if (!S) return;
      out.textContent = '';
      if (readError) out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: readError }));
      var mask = el.alMask.checked;
      out.appendChild(h('div', { class: 'me-tiles' }, KJA.stat('Lines read', fmt(S.lines)), KJA.stat('Formats found', S.formats.length), KJA.stat('Recognised entries', fmt(S.formats.reduce(function (s, k) { return s + S.counts[k]; }, 0))), KJA.stat('Not recognised', fmt(S.unparsed), S.unparsed ? 'mid' : 'good')));
      var ranges = Object.keys(S.range).map(function (k) { return NAMES[k] + ': ' + S.range[k].from + ' to ' + S.range[k].to + ' UTC'; });
      if (ranges.length) out.appendChild(h('p', { class: 'muted', text: ranges.join('. ') + '.' }));
      out.appendChild(h('h3', { text: 'Findings' })); out.appendChild(KJA.findings(S.findings.map(function (f) { return { level: f.level, text: f.text, detail: f.detail }; })));

      if (S.java) {
        var J = S.java;
        out.appendChild(h('h2', { class: 'sub', text: NAMES.java }));
        out.appendChild(h('div', { class: 'me-tiles' }, KJA.stat('Entries', fmt(J.entries)), KJA.stat('ERROR', fmt(J.errors), J.errors ? 'bad' : 'good'), KJA.stat('WARN', fmt(J.warns), J.warns ? 'mid' : 'good'), KJA.stat('INFO', fmt(J.levels.INFO || 0)), KJA.stat('DEBUG and other', fmt(Object.keys(J.levels).reduce(function (s, k) { return /^(ERROR|WARN|INFO)$/.test(k) ? s : s + J.levels[k]; }, 0)))));
        if (J.timeline.bars.length > 1) { var mx = J.timeline.bars.reduce(function (m, b) { return Math.max(m, b.e + b.w); }, 1); sec('Errors and warnings over time (UTC)', table(['From', 'ERROR', 'WARN', ''], J.timeline.bars.map(function (b) { return h('tr', null, h('th', { scope: 'row', text: when(b.t, J.timeline.width) }), h('td', { text: fmt(b.e) }), h('td', { text: fmt(b.w) }), h('td', null, bar(b.e + b.w, mx))); })), 'Each row covers ' + J.timeline.width + ' minute' + (J.timeline.width === 1 ? '' : 's') + '.'); }
        if (J.patterns.length) sec('Known patterns', table(['Pattern', 'Times', 'First', 'Last', 'What to do'], J.patterns.map(function (p) { return h('tr', null, h('th', { scope: 'row', text: p.title }), h('td', { text: fmt(p.n) }), h('td', { text: p.first }), h('td', { text: p.last }), h('td', null, p.advice, p.tool ? [' ', h('a', { href: '../' + p.tool + '/', text: 'Open the Oak index generator' })] : null)); })), 'These are matches against well-known messages. They are hints, not diagnoses.');
        if (J.sigs.length) sec('Most frequent errors and warnings', table(['Level', 'Logger', 'Message (numbers and ids merged)', 'Times', 'First', 'Last', 'Exception'], J.sigs.map(function (s) { return h('tr', null, h('td', { text: s.level }), h('td', null, code(s.logger)), h('td', { text: s.msg }), h('td', { text: fmt(s.n) }), h('td', { text: s.first }), h('td', { text: s.last }), h('td', null, s.cause ? code(s.cause) : s.exc ? code(s.exc) : '-')); })));
        if (J.excs.length) sec('Exception types (root cause when there is one)', table(['Exception', 'Times', 'First logger', 'First', 'Last'], J.excs.map(function (x) { return h('tr', null, h('th', { scope: 'row' }, code(x.exc)), h('td', { text: fmt(x.n) }), h('td', null, code(x.logger)), h('td', { text: x.first }), h('td', { text: x.last })); })));
        if (J.loggers.length) sec('Noisiest loggers', table(['Logger', 'Entries', 'ERROR', 'WARN'], J.loggers.map(function (x) { return h('tr', null, h('th', { scope: 'row' }, code(x.logger)), h('td', { text: fmt(x.n) }), h('td', { text: fmt(x.errors) }), h('td', { text: fmt(x.warns) })); })));
        if (J.pods.length > 1) sec('By pod', table(['Pod', 'Entries', 'ERROR'], J.pods.map(function (x) { return h('tr', null, h('th', { scope: 'row', text: x.pod }), h('td', { text: fmt(x.n) }), h('td', { text: fmt(x.errors) })); })));
      }
      if (S.request) {
        var R = S.request;
        out.appendChild(h('h2', { class: 'sub', text: NAMES.request }));
        out.appendChild(h('div', { class: 'me-tiles' }, KJA.stat('Requests paired', fmt(R.paired)), KJA.stat('Median', ms(R.dur.p50)), KJA.stat('95th percentile', ms(R.dur.p95)), KJA.stat('99th percentile', ms(R.dur.p99)), KJA.stat('Slowest', ms(R.dur.max))));
        if (R.slow.length) sec('Slowest requests', table(['Time', 'Method', 'Path', 'Status', 'Duration'], R.slow.map(function (s) { return h('tr', null, h('td', { text: s.at }), h('td', { text: s.method }), h('td', null, code(s.url)), h('td', { text: s.status }), h('td', { text: ms(s.ms) })); })));
        if (R.groups.length) sec('Where the time goes, by path group', table(['Group', 'Requests', 'Total time', 'Average', 'Slowest', '5xx'], R.groups.map(function (g) { return h('tr', null, h('th', { scope: 'row' }, code(g.group)), h('td', { text: fmt(g.n) }), h('td', { text: ms(g.total) }), h('td', { text: ms(g.avg) }), h('td', { text: ms(g.max) }), h('td', { text: fmt(g.e5) })); })), 'Sorted by total time spent. A group with many fast requests can matter more than one slow request.');
        sec('Status classes and methods', table(['Kind', 'Value', 'Requests'], kv(R.status).map(function (k) { return h('tr', null, h('td', { text: 'Status' }), h('th', { scope: 'row', text: k }), h('td', { text: fmt(R.status[k]) })); }).concat(kv(R.methods).map(function (k) { return h('tr', null, h('td', { text: 'Method' }), h('th', { scope: 'row', text: k }), h('td', { text: fmt(R.methods[k]) })); }))));
      }
      if (S.access) {
        var A = S.access;
        out.appendChild(h('h2', { class: 'sub', text: NAMES.access }));
        out.appendChild(h('div', { class: 'me-tiles' }, KJA.stat('Requests', fmt(A.entries)), KJA.stat('4xx', fmt(A.status['4xx'] || 0)), KJA.stat('5xx', fmt(A.status['5xx'] || 0), A.status['5xx'] ? 'bad' : 'good'), KJA.stat('Bytes served', fmt(Math.round(A.bytes / 1024)) + ' KB')));
        if (A.timeline.bars.length > 1) { var mx2 = A.timeline.bars.reduce(function (m, b) { return Math.max(m, b.n); }, 1); sec('Requests over time (UTC)', table(['From', 'Requests', '5xx', ''], A.timeline.bars.map(function (b) { return h('tr', null, h('th', { scope: 'row', text: when(b.t, A.timeline.width) }), h('td', { text: fmt(b.n) }), h('td', { text: fmt(b.e5) }), h('td', null, bar(b.n, mx2))); })), 'Each row covers ' + A.timeline.width + ' minute' + (A.timeline.width === 1 ? '' : 's') + '.'); }
        sec('Top paths', table(['Path', 'Requests', 'Bytes', '4xx', '5xx'], A.paths.map(function (p) { return h('tr', null, h('th', { scope: 'row' }, code(p.path)), h('td', { text: fmt(p.n) }), h('td', { text: fmt(p.bytes) }), h('td', { text: fmt(p.e4) }), h('td', { text: fmt(p.e5) })); })));
        if (A.errs.length) sec('Top 4xx and 5xx URLs', table(['Status and path', 'Requests'], A.errs.map(function (e) { return h('tr', null, h('th', { scope: 'row' }, code(e.key)), h('td', { text: fmt(e.n) })); })));
        if (A.big.length) sec('Largest responses', table(['Path', 'Status', 'Bytes'], A.big.map(function (b) { return h('tr', null, h('th', { scope: 'row' }, code(b.path)), h('td', { text: String(b.status) }), h('td', { text: fmt(b.bytes) })); })));
        if (A.uas.length) sec('Top user agents', table(['User agent', 'Requests'], A.uas.map(function (u) { return h('tr', null, h('td', null, code(u.ua)), h('td', { text: fmt(u.n) })); })));
        if (A.users.length) sec('Users (author log)', table(['User', 'Requests'], A.users.map(function (u) { return h('tr', null, h('th', { scope: 'row', text: L.maskUser(u.user, mask) }), h('td', { text: fmt(u.n) })); })), mask ? 'User names are masked. Untick the option to show them.' : 'User names are shown. They are personal data.');
        if (A.ips.length) sec('Client addresses', table(['Address', 'Requests', '4xx', '5xx'], A.ips.map(function (i) { return h('tr', null, h('th', { scope: 'row', text: L.maskIp(i.ip, mask) }), h('td', { text: fmt(i.n) }), h('td', { text: fmt(i.e4) }), h('td', { text: fmt(i.e5) })); })));
        if (A.probes.length) sec('Scanner-style paths', table(['Path', 'Requests'], A.probes.map(function (p) { return h('tr', null, h('th', { scope: 'row' }, code(p.path)), h('td', { text: fmt(p.n) })); })));
        if (A.pods.length > 1) sec('By pod', table(['Pod', 'Requests', '5xx'], A.pods.map(function (x) { return h('tr', null, h('th', { scope: 'row', text: x.pod }), h('td', { text: fmt(x.n) }), h('td', { text: fmt(x.e5) })); })));
      }
      if (S.dispatcher) {
        var D = S.dispatcher;
        out.appendChild(h('h2', { class: 'sub', text: NAMES.dispatcher }));
        out.appendChild(h('div', { class: 'me-tiles' }, KJA.stat('Entries', fmt(D.entries)), KJA.stat('Median', ms(D.dur.p50)), KJA.stat('95th percentile', ms(D.dur.p95)), KJA.stat('Slowest', ms(D.dur.max)), KJA.stat('Hit share (hit vs miss)', D.hitShare == null ? '-' : D.hitShare + '%')));
        sec('Cache actions', table(['Action as logged', 'Entries'], kv(D.actions).map(function (k) { return h('tr', null, h('th', { scope: 'row', text: k }), h('td', { text: fmt(D.actions[k]) })); })), 'Counts of the action the Dispatcher logged. The tool does not interpret actions other than hit and miss.');
        if (D.miss.length) sec('Paths that miss most often', table(['Path', 'Misses', 'Average time'], D.miss.map(function (m) { return h('tr', null, h('th', { scope: 'row' }, code(m.path)), h('td', { text: fmt(m.n) }), h('td', { text: ms(m.avg) })); })));
        if (D.slow.length) sec('Slowest Dispatcher entries', table(['Method', 'Path', 'Status', 'Action', 'Duration'], D.slow.map(function (s) { return h('tr', null, h('td', { text: s.method }), h('td', null, code(s.url)), h('td', { text: s.status }), h('td', { text: s.action }), h('td', { text: ms(s.ms) })); })));
      }
      if (S.httpderror) {
        var H = S.httpderror;
        out.appendChild(h('h2', { class: 'sub', text: NAMES.httpderror }));
        out.appendChild(h('div', { class: 'me-tiles' }, KJA.stat('Entries', fmt(H.entries)), KJA.stat('Shutdowns (SIGTERM)', fmt(H.restarts)), KJA.stat('Starts', fmt(H.starts))));
        sec('Levels', table(['Level', 'Entries'], kv(H.levels).map(function (k) { return h('tr', null, h('th', { scope: 'row', text: k }), h('td', { text: fmt(H.levels[k]) })); })));
        if (H.codes.length) sec('Apache message codes', table(['Code', 'Level', 'Times', 'Sample'], H.codes.map(function (c) { return h('tr', null, h('th', { scope: 'row', text: c.code }), h('td', { text: c.level }), h('td', { text: fmt(c.n) }), h('td', { text: c.sample })); })));
        if (H.msgs.length) sec('Most frequent messages', table(['Level', 'Message', 'Times'], H.msgs.map(function (m) { return h('tr', null, h('td', { text: m.level }), h('td', { text: m.msg }), h('td', { text: fmt(m.n) })); })));
      }
      var copy = JSON.parse(JSON.stringify(S));
      if (copy.access) { copy.access.users = copy.access.users.map(function (u) { return { user: L.maskUser(u.user, mask), n: u.n }; }); copy.access.ips = copy.access.ips.map(function (i) { return { ip: L.maskIp(i.ip, mask), n: i.n, e4: i.e4, e5: i.e5 }; }); }
      out.appendChild(h('div', { class: 'kt-row' }, h('button', { type: 'button', class: 'btn ghost pc-sm', text: 'Download summary (JSON)', onclick: function () { KJA.download(JSON.stringify(copy, null, 2), 'aem-log-summary.json', 'application/json'); } })));
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var files = Array.prototype.slice.call(el.alFiles.files || []), text = el.alText.value;
      if (!files.length && !text.trim()) { out.hidden = false; out.textContent = ''; out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'Choose one or more log files, or paste some log lines.' })); return; }
      analyse(text.trim() ? text : '', files);
    });
    document.getElementById('alSample').addEventListener('click', function () {
      el.alText.value = ''; el.alFiles.value = '';
      var texts = L.sampleFiles().map(function (f) { return f.text; }).join('\n');
      analyse(texts, []);
    });
    cancelBtn.addEventListener('click', function () { cancelled = true; });
    ['alMask'].forEach(function (id) { el[id].addEventListener('change', function () { if (S) render(); }); });
    el.alStrip.addEventListener('change', function () { if (S) status.textContent = 'Run the analysis again to apply this option.'; });
    var drop = document.getElementById('alDrop');
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); }); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) { try { el.alFiles.files = e.dataTransfer.files; } catch (x) { /* some browsers block assignment */ } } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
