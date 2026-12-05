/* AEM Assets bulk metadata CSV and file name checker: interface. Needs kit.js, aem-kit.js and assets-csv.js. Nothing is uploaded. */
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;

  var SAMPLE_CSV = [
    'assetPath,dc:title,Dc:Description,cq:tags,xmp:CreateDate {{Date}},dam:size {{Long}},acme:brand,rating {{Integer}}',
    '/content/dam/summer/hero image #1.jpg,Summer hero,"Beach, sunset",summer|sale,2026-06-01T09:30:00.000+05:30,2048,Northwind,5',
    '/content/dam/summer/logo.png,Logo,,brand,2026-13-01T09:30:00.000Z,12x,Northwind,4',
    'content/dam/summer/banner.jpg,Banner,Wide,summer,2026-06-01,512,Northwind,3',
    '/content/dam/summer/v1.2/poster.pdf,Poster,Print,sale|print',
    '/content/dam/summer/logo.png,Duplicate,,,2026-06-02T00:00:00.000Z,10,Northwind,2'
  ].join('\n');
  var SAMPLE_NAMES = ['Brand Assets/Summer 2026/hero image #1.jpg', 'Brand Assets/Summer 2026/Sale & Promo.png', 'Brand Assets/Summer 2026/logo.PNG', 'Brand Assets/Summer 2026/logo.png',
    'Brand Assets/v1.2 final/poster.pdf', 'Brand Assets/Summer 2026/ends with dot.', 'Brand Assets/README', 'Brand Assets/ok-file.jpg'].join('\n');

  function init() {
    var tabCsv = document.getElementById('acTabCsv'); if (!tabCsv) return;
    var h = root.KJTools.h, A = root.KJAssetsCsv;
    var tabs = [tabCsv, document.getElementById('acTabNames')], panels = [document.getElementById('acPanelCsv'), document.getElementById('acPanelNames')];

    function select(i, focus) {
      tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i ? 'true' : 'false'); t.tabIndex = k === i ? 0 : -1; panels[k].hidden = k !== i; });
      if (focus) tabs[i].focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); select((i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length, true); }
      });
    });
    select(0);

    /* rules table */
    var rulesBox = document.getElementById('acRules');
    rulesBox.appendChild(h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' },
      h('thead', null, h('tr', null, ['Rule', 'Severity', 'What it checks', 'Where it comes from'].map(function (t) { return h('th', { scope: 'col', text: t }); }))),
      h('tbody', null, A.RULES.map(function (r) { return h('tr', null, h('th', { scope: 'row', text: r[0] }), h('td', { text: r[1] }), h('td', { text: r[2] }), h('td', { text: r[3] })); })))));

    function pill(level) { return h('span', { class: 'pc-pill' + (level === 'info' ? ' pc-info' : ''), text: level === 'error' ? 'Fix' : level === 'warn' ? 'Check' : 'Note' }); }
    var liClass = { error: 'pc-f-critical', warn: 'pc-f-warn', info: '' };
    function renderFindings(list) {
      return h('ul', { class: 'kt-findings' }, list.map(function (f) {
        var ex = f.examples.map(function (e) { return 'line ' + e.line + (e.col ? ', column ' + e.col : '') + (e.name ? ' (' + e.name + ')' : '') + (e.sample ? ': ' + e.sample : ''); });
        return h('li', { class: liClass[f.level] || '' }, pill(f.level), ' ', h('strong', { text: f.rule }), ' ', f.message, f.count > 1 ? ' (' + f.count.toLocaleString('en-US') + ' times)' : '',
          ex.length ? h('small', { text: 'e.g. ' + ex.join(' | ') }) : null);
      }));
    }
    function findingsCsv(list) {
      var rows = [['rule', 'severity', 'count', 'message', 'first_examples']];
      list.forEach(function (f) { rows.push([f.rule, f.level, f.count, f.message, f.examples.map(function (e) { return 'line ' + e.line + (e.col ? ' col ' + e.col : '') + (e.sample ? ' ' + e.sample : ''); }).join(' ; ')]); });
      return A.toCsv(rows);
    }
    function button(text, fn, cls) { return h('button', { type: 'button', class: cls || 'btn ghost pc-sm', text: text, onclick: fn }); }

    /* ---- CSV panel ---- */
    var csvForm = document.getElementById('acCsvForm'), csvOut = document.getElementById('acCsvOut');
    document.getElementById('acFile').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      if (f.size > 40 * 1024 * 1024) { csvOut.hidden = false; csvOut.textContent = ''; csvOut.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'That file is over 40 MB. Split it into smaller CSV files first.' })); return; }
      f.text().then(function (t) { csvForm.elements.acCsvText.value = t; runCsv(); });
    });
    document.getElementById('acCsvSample').addEventListener('click', function () { csvForm.elements.acCsvText.value = SAMPLE_CSV; runCsv(); });
    csvForm.addEventListener('submit', function (e) { e.preventDefault(); runCsv(); });
    function runCsv() {
      csvOut.hidden = false; csvOut.textContent = ''; csvOut.appendChild(h('p', { class: 'muted', text: 'Checking...' }));
      setTimeout(function () {
        var el = csvForm.elements, text = el.acCsvText.value;
        csvOut.textContent = '';
        if (!text.trim()) { csvOut.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'Choose a CSV file or paste its contents first.' })); return; }
        var r = A.checkCsv(text, { separator: el.acSep.value, multiDelimiter: el.acMulti.value, pathColumn: el.acPathCol.value.trim() || 'assetPath', batchSize: el.acBatch.value });
        var ready = r.errors === 0;
        csvOut.appendChild(h('div', { class: 'me-tiles' },
          KJA.stat('Rows', r.summary.rows.toLocaleString('en-US')), KJA.stat('Columns', r.summary.columns),
          KJA.stat('Must fix', r.errors, r.errors ? 'bad' : 'good'), KJA.stat('To check', r.warnings, r.warnings ? 'mid' : 'good'),
          KJA.stat('Batches', r.summary.batches ? r.summary.batches.toLocaleString('en-US') + ' of ' + r.settings.batchSize : '-')));
        csvOut.appendChild(h('div', { class: 'kt-verdict ' + (ready ? 'kt-allow' : 'kt-deny') }, ready ? 'No blocking problems found' : r.errors + ' kind(s) of problem to fix before importing',
          h('small', { text: ready ? 'Run a small test import (for example 5 rows) in a non-production environment before the full file. This check cannot see your repository.' : 'Fix the items marked "Fix", then check again. Items marked "Check" are worth a look.' })));
        if (r.summary.blankRows) csvOut.appendChild(h('p', { class: 'muted', text: r.summary.blankRows + ' blank line(s) were skipped.' }));
        if (r.findings.length) {
          csvOut.appendChild(h('h3', { text: 'Findings' }));
          csvOut.appendChild(renderFindings(r.findings));
          csvOut.appendChild(h('div', { class: 'kt-row' }, button('Download findings (CSV)', function () { KJA.download(findingsCsv(r.findings), 'metadata-csv-findings.csv', 'text/csv'); })));
        } else csvOut.appendChild(h('p', { text: 'No findings.' }));
        if (r.headers.length) {
          csvOut.appendChild(h('h3', { text: 'How the columns were read' }));
          csvOut.appendChild(h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' },
            h('thead', null, h('tr', null, ['#', 'Property', 'Type', 'Multi value', 'Note'].map(function (t) { return h('th', { scope: 'col', text: t }); }))),
            h('tbody', null, r.headers.slice(0, 200).map(function (c, i) {
              var isPath = c.name === r.settings.pathColumn && !c.typeGiven;
              return h('tr', null, h('th', { scope: 'row', text: String(i + 1) }), h('td', null, h('code', { text: c.name || '(empty)' })),
                h('td', { text: isPath ? 'asset path' : (c.bad ? 'invalid' : c.type.replace(/^./, function (x) { return x.toUpperCase(); }) + (c.typeGiven ? '' : ' (default)')) }),
                h('td', { text: c.multi ? 'Yes' : 'No' }), h('td', { text: c.dateFormat ? 'custom DateFormat: ' + c.dateFormat : '' }));
            })))));
        }
      }, 20);
    }

    /* ---- file name panel ---- */
    var nForm = document.getElementById('acNamesForm'), nOut = document.getElementById('acNamesOut');
    document.getElementById('acNamesSample').addEventListener('click', function () { nForm.elements.acNamesText.value = SAMPLE_NAMES; nForm.elements.acBase.value = '/content/dam/brand'; runNames(); });
    document.getElementById('acDir').addEventListener('change', function (e) {
      var files = Array.prototype.slice.call(e.target.files || [], 0, 200000);
      nForm.elements.acNamesText.value = files.map(function (f) { return f.webkitRelativePath || f.name; }).join('\n');
      runNames();
    });
    nForm.addEventListener('submit', function (e) { e.preventDefault(); runNames(); });
    function runNames() {
      nOut.hidden = false; nOut.textContent = '';
      var el = nForm.elements, text = el.acNamesText.value;
      if (!text.trim()) { nOut.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'Paste a list of file names or paths, or choose a folder first.' })); return; }
      var base = el.acBase.value.trim();
      if (base && base.charAt(0) !== '/') { nOut.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'The target folder must be an absolute path such as /content/dam/brand.' })); return; }
      var files = Array.prototype.slice.call(document.getElementById('acDir').files || [], 0, 200000), sizes;
      try { sizes = A.checkSizes(files, el.acMaxSize.value); }
      catch (error) { nOut.appendChild(h('p', { class: 'pc-error', role: 'alert', text: error.message })); return; }
      if (files.length) {
        nOut.appendChild(h('p', { text: sizes.checked.toLocaleString('en-US') + ' selected file sizes checked' + (sizes.limit === null ? '; enter your own maximum to flag large files.' : ' against your ' + sizes.limit + ' MiB threshold: ' + sizes.oversized.length + ' over limit.') }));
        if (document.getElementById('acDir').files.length > files.length) nOut.appendChild(h('p', { class: 'pc-error', text: 'Only the first 200,000 selected files were checked. Split the selection to check the rest.' }));
        if (sizes.oversized.length) {
          nOut.appendChild(h('ul', { class: 'kt-findings' }, sizes.oversized.slice(0, 100).map(function (file) {
            return h('li', { class: 'pc-f-warn', text: file.path + ': ' + (file.size / 1048576).toFixed(2) + ' MiB' });
          })));
          if (sizes.oversized.length > 100) nOut.appendChild(h('p', { text: 'Showing the first 100 oversized files.' }));
          nOut.appendChild(button('Download oversized files (CSV)', function () {
            KJA.download(A.toCsv([['path', 'size_bytes']].concat(sizes.oversized.map(function (f) { return [/^[\s]*[=+\-@]/.test(f.path) ? "'" + f.path : f.path, f.size]; }))), 'oversized-files.csv', 'text/csv');
          }));
        }
      } else if (el.acMaxSize.value) nOut.appendChild(h('p', { class: 'muted', text: 'Pasted names have no file sizes. Select a folder to check sizes.' }));
      var r = A.checkNames(text, { basePath: base }), changed = r.rows.filter(function (x) { return x.changed; });
      nOut.appendChild(h('div', { class: 'me-tiles' }, KJA.stat('Names checked', r.rows.length.toLocaleString('en-US')),
        KJA.stat('Blocked by AEM', r.errors, r.errors ? 'bad' : 'good'), KJA.stat('Suggested renames', changed.length, changed.length ? 'mid' : 'good')));
      if (r.truncated) nOut.appendChild(h('p', { class: 'muted', text: 'Only the first 200,000 lines were checked.' }));
      if (r.findings.length) { nOut.appendChild(h('h3', { text: 'Findings' })); nOut.appendChild(renderFindings(r.findings)); }
      var shown = r.rows.filter(function (x) { return x.issues.length || x.changed; }).slice(0, 500);
      if (shown.length) {
        nOut.appendChild(h('h3', { text: 'Names to fix' + (shown.length === 500 ? ' (first 500)' : '') }));
        nOut.appendChild(h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' },
          h('thead', null, h('tr', null, ['Line', 'Original', 'Problems', 'Suggested'].map(function (t) { return h('th', { scope: 'col', text: t }); }))),
          h('tbody', null, shown.map(function (x) {
            return h('tr', null, h('th', { scope: 'row', text: String(x.line) }), h('td', null, h('code', { text: x.original })),
              h('td', { text: x.issues.map(function (i) { return i.rule + ': ' + i.msg; }).join('; ') || '-' }), h('td', null, h('code', { text: x.suggested })));
          })))));
      }
      var map = [['original', 'suggested', 'problems']].concat(r.rows.filter(function (x) { return x.changed || x.issues.length; }).map(function (x) { return [x.original, x.suggested, x.issues.map(function (i) { return i.rule + ' ' + i.msg; }).join('; ')]; }));
      nOut.appendChild(h('div', { class: 'kt-row' },
        map.length > 1 ? button('Download rename map (CSV)', function () { KJA.download(A.toCsv(map), 'rename-map.csv', 'text/csv'); }) : null,
        button('Download metadata CSV template', function () { KJA.download(A.buildTemplate(r.rows), 'metadata-import-template.csv', 'text/csv'); })));
      nOut.appendChild(h('p', { class: 'muted', text: 'Suggested names follow Adobe\'s own advice for & and # and spaces. Other forbidden characters are replaced with a hyphen, which is my convention, not an Adobe rule. Check the result with the people who own the naming standard.' }));
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
