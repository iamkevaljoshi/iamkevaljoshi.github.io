/* Database toolkit: interface. Needs kit.js, aem-kit.js and db-toolkit.js. Nothing is uploaded. */
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;

  var PLAN_SAMPLE = '[{"Plan":{"Node Type":"Gather Merge","Parallel Aware":false,"Async Capable":false,"Startup Cost":30637.75,"Total Cost":59806.46,"Plan Rows":250000,"Plan Width":61,"Actual Startup Time":315.167,"Actual Total Time":466.067,"Actual Rows":300000,"Actual Loops":1,"Workers Planned":2,"Workers Launched":2,"Shared Hit Blocks":3834,"Shared Read Blocks":0,"Temp Read Blocks":11043,"Temp Written Blocks":11859,"Plans":[{"Node Type":"Sort","Parent Relationship":"Outer","Parallel Aware":false,"Async Capable":false,"Startup Cost":29637.73,"Total Cost":29950.23,"Plan Rows":125000,"Plan Width":61,"Actual Startup Time":303.973,"Actual Total Time":328.806,"Actual Rows":100000,"Actual Loops":3,"Sort Key":["note","created_at"],"Sort Method":"external merge","Sort Space Used":7864,"Sort Space Type":"Disk","Shared Hit Blocks":3834,"Shared Read Blocks":0,"Temp Read Blocks":11043,"Temp Written Blocks":11859,"Plans":[{"Node Type":"Seq Scan","Parent Relationship":"Outer","Parallel Aware":true,"Async Capable":false,"Relation Name":"orders","Alias":"orders","Startup Cost":0.0,"Total Cost":4954.0,"Plan Rows":125000,"Plan Width":61,"Actual Startup Time":0.012,"Actual Total Time":25.054,"Actual Rows":100000,"Actual Loops":3,"Shared Hit Blocks":3704,"Shared Read Blocks":0,"Temp Read Blocks":0,"Temp Written Blocks":0}]}]},"Planning Time":0.079,"Execution Time":505.208}]';
  var ORA_SAMPLE = "CREATE TABLE orders (\n  id          NUMBER(10)      NOT NULL,\n  customer_id NUMBER(10)      NOT NULL,\n  code        VARCHAR2(20 CHAR),\n  amount      NUMBER(12,2),\n  status      NUMBER(1) DEFAULT 0,\n  notes       CLOB,\n  created_at  DATE DEFAULT SYSDATE,\n  updated_at  TIMESTAMP(6) WITH LOCAL TIME ZONE\n) TABLESPACE users;\n\nCREATE SEQUENCE orders_seq;\n\nINSERT INTO orders (id, customer_id, code, created_at)\nVALUES (orders_seq.NEXTVAL, 42, NVL(:code, 'N/A'), SYSDATE);\n\nSELECT c.name, DECODE(o.status, 0, 'new', 1, 'paid', 'other') AS state,\n       LISTAGG(o.code, ',') WITHIN GROUP (ORDER BY o.code) AS codes\nFROM customers c, orders o\nWHERE c.id = o.customer_id(+)\n  AND o.note IS NULL OR o.note = ''\n  AND ROWNUM <= 10\nGROUP BY c.name, o.status;\n\nSELECT SYSDATE FROM DUAL;\nSELECT ADD_MONTHS(DATE '2024-04-30', 1) FROM DUAL;";

  function init() {
    var tabEls = [document.getElementById('dbTabPool'), document.getElementById('dbTabPlan'), document.getElementById('dbTabOra')];
    if (!tabEls[0]) return;
    var h = root.KJTools.h, D = root.KJDb, A = root.KJA;
    var panels = [document.getElementById('dbPanelPool'), document.getElementById('dbPanelPlan'), document.getElementById('dbPanelOra')];
    function select(i, focus) {
      tabEls.forEach(function (t, k) { t.setAttribute('aria-selected', k === i ? 'true' : 'false'); t.tabIndex = k === i ? 0 : -1; panels[k].hidden = k !== i; });
      if (focus) tabEls[i].focus();
    }
    tabEls.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); select((i + (e.key === 'ArrowRight' ? 1 : tabEls.length - 1)) % tabEls.length, true); }
      });
    });
    select(0);
    var hash = (location.hash || '').replace('#', '');
    if (hash === 'explain') select(1); else if (hash === 'oracle') select(2);

    function err(box, msg) { box.hidden = false; box.textContent = ''; box.appendChild(h('p', { class: 'pc-error', role: 'alert', text: msg })); }
    function table(head, rows) {
      return h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' },
        h('thead', null, h('tr', null, head.map(function (t) { return h('th', { scope: 'col', text: t }); }))),
        h('tbody', null, rows)));
    }

    /* ---------- tab 1: pool sizing ---------- */
    var pf = document.getElementById('dbPoolForm'), pel = pf.elements, po = document.getElementById('dbPoolOut');
    function syncPooler() {
      var on = pel.dbPooler.checked;
      ['dbMode', 'dbPairs', 'dbTx', 'dbPrep'].forEach(function (n) { pel[n].disabled = !on; });
    }
    pel.dbPooler.addEventListener('change', syncPooler); syncPooler();
    pf.addEventListener('submit', function (e) {
      e.preventDefault();
      var r = D.sizePool({
        instances: pel.dbInst.value, surge: pel.dbSurge.value, rps: pel.dbRps.value, holdMs: pel.dbHold.value, headroom: pel.dbHead.value,
        cores: pel.dbCores.value, spindles: pel.dbSpindles.value, maxConn: pel.dbMax.value, reserved: pel.dbReserved.value,
        connTimeout: pel.dbTimeout.value, lifeSec: pel.dbLife.value, pooler: pel.dbPooler.checked, mode: pel.dbMode.value,
        pairs: pel.dbPairs.value, txMs: pel.dbTx.value, prepared: pel.dbPrep.checked
      });
      po.hidden = false; po.textContent = '';
      if (r.errors.length) { po.appendChild(h('ul', { class: 'kt-findings', role: 'alert' }, r.errors.map(function (m) { return h('li', { class: 'pc-f-critical' }, h('span', { class: 'pc-pill', text: 'Fix' }), ' ', m); }))); return; }
      var s = r.stats;
      var tiles = [A.stat('Pool size per instance', r.hikari.maximumPoolSize, 'good'), A.stat('In use per instance (Little)', D.fmtNum(s.littleConc)), A.stat('Formula value (cores x 2 + spindles)', s.ideal), A.stat('Free connection slots', s.budget)];
      if (r.pgbouncer) tiles.push(A.stat('Server connections', r.stats.serverTotal), A.stat('Client connections', s.clients));
      else tiles.push(A.stat('Connections opened', s.serverTotal, s.serverTotal > s.ideal * 2 ? 'bad' : s.serverTotal > s.ideal ? 'mid' : 'good'));
      po.appendChild(h('div', { class: 'me-tiles' }, tiles));
      po.appendChild(h('h3', { text: 'Findings' }));
      po.appendChild(r.findings.length ? A.findings(r.findings.map(function (f) { return { level: f.level, text: f.rule, detail: f.message }; })) : h('p', { text: 'No findings.' }));
      po.appendChild(A.codeBlock('Spring Boot (application.properties)', r.springProps, 'application-hikari.properties', 'These names bind to the HikariCP settings.'));
      po.appendChild(A.codeBlock('HikariCP properties file', r.hikariProps, 'hikari.properties'));
      if (r.pgbouncerIni) po.appendChild(A.codeBlock('PgBouncer (pgbouncer.ini)', r.pgbouncerIni, 'pgbouncer-sizing.ini', 'Add these to the [pgbouncer] section and set the [databases] entries yourself. The 20% client headroom is this tool\'s choice, not a PgBouncer rule.'));
      po.appendChild(A.codeBlock('PostgreSQL', r.postgres, 'postgres-notes.conf'));
      po.appendChild(h('p', { class: 'muted', text: 'Treat these numbers as a starting point. Load test with production-like data, and watch pool wait time, active connections and query latency.' }));
    });

    /* ---------- tab 2: EXPLAIN ---------- */
    var xf = document.getElementById('dbPlanForm'), xo = document.getElementById('dbPlanOut');
    var fileIn = document.getElementById('dbPlanFile');
    fileIn.addEventListener('change', function () {
      var f = fileIn.files && fileIn.files[0]; if (!f) return;
      if (f.size > 5 * 1024 * 1024) { err(xo, 'That file is larger than 5 MB.'); fileIn.value = ''; return; }
      var rd = new FileReader();
      rd.onload = function () { xf.elements.dbPlanText.value = String(rd.result || ''); runPlan(); };
      rd.onerror = function () { err(xo, 'The file could not be read.'); };
      rd.readAsText(f); fileIn.value = '';
    });
    document.getElementById('dbPlanSample').addEventListener('click', function () { xf.elements.dbPlanText.value = PLAN_SAMPLE; runPlan(); });
    xf.addEventListener('submit', function (e) { e.preventDefault(); runPlan(); });
    function ms(v) { return v == null ? '-' : v >= 1000 ? D.fmtNum(v / 1000) + ' s' : v >= 10 ? D.fmtNum(Math.round(v * 10) / 10) + ' ms' : (Math.round(v * 1000) / 1000) + ' ms'; }
    function runPlan() {
      var r = D.analysePlan(xf.elements.dbPlanText.value);
      if (r.error) { err(xo, r.error); return; }
      xo.hidden = false; xo.textContent = '';
      var errs = r.findings.filter(function (f) { return f.level === 'error'; }).length, warns = r.findings.filter(function (f) { return f.level === 'warn'; }).length;
      xo.appendChild(h('div', { class: 'me-tiles' },
        A.stat('Execution time', ms(r.executionMs)), A.stat('Planning time', ms(r.planningMs)), A.stat('Plan nodes', r.nodes.length),
        A.stat('Must fix', errs, errs ? 'bad' : 'good'), A.stat('To check', warns, warns ? 'mid' : 'good')));
      if (r.slowest) xo.appendChild(h('p', null, 'Largest self time: ', h('strong', { text: r.slowest.label }), ' (' + ms(r.slowest.selfMs) + ', ' + D.fmtNum(r.slowest.selfPct) + '% of the run).'));
      xo.appendChild(h('h3', { text: 'Findings' }));
      xo.appendChild(r.findings.length ? A.findings(r.order.map(function (i) { var f = r.findings[i]; return { level: f.level, text: f.rule + (f.nodeLabel ? ': ' + f.nodeLabel : ''), detail: f.message }; })) : h('p', { text: 'No findings. The checks that apply all passed.' }));
      xo.appendChild(h('h3', { text: 'Plan tree' }));
      var rows = r.nodes.map(function (n) {
        var flagged = n.flags.length > 0, hot = r.slowest === n;
        var cell = h('th', { scope: 'row', class: 'db-node', style: 'padding-left:' + (0.6 + n.depth * 1.1) + 'rem' }, h('span', { text: n.label }), flagged ? h('span', { class: 'db-badge', text: String(n.flags.length), title: n.flags.length + ' finding(s) on this node', 'aria-label': n.flags.length + ' findings' }) : null,
          n.executed ? null : h('small', { text: ' never executed' }));
        var est = n.errFactor == null ? '-' : (Math.abs(n.errFactor) < 1.05 ? '1x' : (n.errFactor > 0 ? 'over ' : 'under ') + D.fmtNum(Math.abs(n.errFactor)) + 'x');
        var bar = n.selfPct == null ? null : h('span', { class: 'db-bar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.max(0, Math.min(100, n.selfPct)) + '%' }));
        return h('tr', { class: (flagged ? 'db-flag ' : '') + (hot ? 'db-hot' : '') }, cell,
          h('td', { text: n.estRows == null ? '-' : D.fmtNum(n.estRows) }), h('td', { text: n.actRows == null ? '-' : D.fmtNum(n.actRows) }), h('td', { text: est }),
          h('td', { text: n.loops == null ? '-' : D.fmtNum(n.loops) }), h('td', null, ms(n.selfMs), ' ', bar), h('td', { text: n.selfPct == null ? '-' : D.fmtNum(n.selfPct) + '%' }),
          h('td', { text: n.hit == null && n.read == null ? '-' : D.fmtNum(n.hit || 0) + ' / ' + D.fmtNum(n.read || 0) }));
      });
      xo.appendChild(table(['Node', 'Est. rows', 'Actual rows', 'Estimate', 'Loops', 'Self time', 'Share', 'Buffers hit / read'], rows));
      xo.appendChild(h('p', { class: 'muted', text: 'Self time is the node\'s own time: its total (per-loop time x loops) minus its children. Estimated and actual rows are per loop, as PostgreSQL reports them. ' + (r.parallel ? 'Times inside parallel sections are averaged across the workers and the leader. ' : '') + 'Buffers are totals including child nodes.' }));
      xo.appendChild(A.codeBlock('Text summary', D.planSummary(r), 'plan-findings.txt', 'Paste this into a ticket or a pull request.'));
    }

    /* ---------- tab 3: Oracle to PostgreSQL ---------- */
    var of = document.getElementById('dbOraForm'), oo = document.getElementById('dbOraOut');
    document.getElementById('dbOraSample').addEventListener('click', function () { of.elements.dbOraText.value = ORA_SAMPLE; runOra(); });
    of.addEventListener('submit', function (e) { e.preventDefault(); runOra(); });
    var KIND = { auto: ['Converted', ''], review: ['Review', 'pc-f-warn'], semantic: ['Behaves differently', 'pc-f-critical'] };
    function runOra() {
      var r = D.analyseOracle(of.elements.dbOraText.value);
      if (r.error) { err(oo, r.error); return; }
      oo.hidden = false; oo.textContent = '';
      oo.appendChild(h('div', { class: 'me-tiles' }, A.stat('Converted automatically', r.stats.auto, 'good'), A.stat('To review', r.stats.review, r.stats.review ? 'mid' : 'good'), A.stat('Behave differently', r.stats.semantic, r.stats.semantic ? 'bad' : 'good'), A.stat('Lines', r.stats.lines)));
      oo.appendChild(h('p', { class: 'muted', text: 'The converted text only changes types and a few safe functions. It is a first draft, not a finished migration: everything marked Review or Behaves differently needs a person and a test.' }));
      oo.appendChild(A.codeBlock('Converted SQL (draft)', r.converted, 'converted-postgresql.sql'));
      oo.appendChild(h('h3', { text: 'What was found' }));
      if (!r.groups.length) oo.appendChild(h('p', { text: 'Nothing from the rule list was found in this text.' }));
      r.groups.forEach(function (g) {
        var k = KIND[g.kind];
        var body = h('div', { class: 'db-group' },
          g.note ? h('p', { text: g.note }) : null,
          h('p', { class: 'muted' }, 'PostgreSQL: ', h('code', { text: g.pg }), ' · Source: ' + g.src),
          table(g.kind === 'auto' ? ['Line', 'Found', 'Becomes'] : ['Line', 'Found'], g.hits.map(function (x) {
            return h('tr', null, h('th', { scope: 'row', text: String(x.line) }), h('td', null, h('code', { text: x.text })), g.kind === 'auto' ? h('td', null, h('code', { text: x.to === '' ? '(removed)' : x.to })) : null);
          })),
          g.count > g.hits.length ? h('p', { class: 'muted', text: 'Showing the first ' + g.hits.length + ' of ' + g.count + '.' }) : null);
        oo.appendChild(h('details', { class: 'db-det ' + k[1], open: g.kind !== 'auto' && r.groups.length < 8 ? true : null }, h('summary', null, h('span', { class: 'pc-pill' + (g.kind === 'auto' ? ' pc-info' : ''), text: k[0] }), ' ', h('strong', { text: g.title }), ' (' + g.count + ')'), body));
      });
    }

    /* ---------- reference tables ---------- */
    document.getElementById('dbTypes').appendChild(table(['Oracle type', 'PostgreSQL type', 'Note', 'Source'], D.TYPE_TABLE.map(function (t) { return h('tr', null, h('th', { scope: 'row', text: t[0] }), h('td', null, h('code', { text: t[1] })), h('td', { text: t[2] }), h('td', { text: t[3] })); })));
    document.getElementById('dbRules').appendChild(table(['Rule', 'Kind', 'PostgreSQL', 'Source'], D.ORACLE_RULES.map(function (r) { return h('tr', null, h('th', { scope: 'row', text: r.title }), h('td', { text: KIND[r.kind][0] }), h('td', { text: r.pg }), h('td', { text: r.src })); })));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
