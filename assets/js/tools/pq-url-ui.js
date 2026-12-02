/* Persisted query URL helper: interface. Needs kit.js, aem-kit.js and pq-url.js. Nothing is uploaded. */
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;

  function init() {
    var t0 = document.getElementById('pqTabBuild'); if (!t0) return;
    var h = root.KJTools.h, P = root.KJPq, A = root.KJA;
    var tabs = [t0, document.getElementById('pqTabCheck'), document.getElementById('pqTabCache')];
    var panels = [document.getElementById('pqPanelBuild'), document.getElementById('pqPanelCheck'), document.getElementById('pqPanelCache')];
    function select(i, focus) { tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i ? 'true' : 'false'); t.tabIndex = k === i ? 0 : -1; panels[k].hidden = k !== i; }); if (focus) tabs[i].focus(); }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i); });
      t.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); select((i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length, true); } });
    });
    select(0);

    function errors(box, list) {
      box.hidden = false; box.textContent = '';
      box.appendChild(h('ul', { class: 'kt-findings', role: 'alert' }, list.map(function (m) { return h('li', { class: 'pc-f-critical' }, h('span', { class: 'pc-pill', text: 'Fix' }), ' ', m); })));
    }
    function fl(list) { return list.length ? A.findings(list) : h('p', { text: 'No findings.' }); }

    /* ---------- build ---------- */
    var bf = document.getElementById('pqBuildForm'), be = bf.elements, bo = document.getElementById('pqBuildOut'), rowsBox = document.getElementById('pqRows');
    function addRow(v) {
      v = v || { name: '', value: '' };
      var n = h('input', { type: 'text', 'aria-label': 'Variable name', spellcheck: 'false', value: v.name, placeholder: 'activity' });
      var val = h('input', { type: 'text', 'aria-label': 'Variable value', spellcheck: 'false', value: v.value, placeholder: 'Camping' });
      var rm = h('button', { type: 'button', class: 'btn ghost pc-sm', text: 'Remove', 'aria-label': 'Remove this variable' });
      var row = h('div', { class: 'pq-row' }, n, val, rm);
      rm.addEventListener('click', function () { row.remove(); });
      row._get = function () { return { name: n.value, value: val.value }; };
      rowsBox.appendChild(row); return row;
    }
    document.getElementById('pqAdd').addEventListener('click', function () { addRow().querySelector('input').focus(); });
    addRow({ name: 'activity', value: 'Camping' });
    document.getElementById('pqBuildSample').addEventListener('click', function () {
      be.pqHost.value = 'https://publish-p123-e456.adobeaemcloud.com'; be.pqConfig.value = 'wknd'; be.pqName.value = 'plain-article-query-parameters';
      rowsBox.textContent = ''; addRow({ name: 'apath', value: '/content/dam/wknd/en/magazine/alaska-adventure/alaskan-adventures' }); addRow({ name: 'withReference', value: 'false' });
      bf.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    });
    bf.addEventListener('submit', function (e) {
      e.preventDefault();
      var r = P.build({ host: be.pqHost.value, config: be.pqConfig.value, name: be.pqName.value, vars: Array.prototype.map.call(rowsBox.children, function (x) { return x._get(); }), sort: be.pqSort.checked, form: be.pqForm.value, keepSlashes: be.pqKeep.checked });
      if (r.errors.length) { errors(bo, r.errors); return; }
      bo.hidden = false; bo.textContent = '';
      bo.appendChild(A.codeBlock(r.form === 'trailing' ? 'Request URL (readable, trailing semicolon)' : 'Request URL (fully encoded)', r.url, 'persisted-query-url.txt', r.host ? null : 'Add your publish host in front of this path.'));
      bo.appendChild(A.codeBlock(r.form === 'trailing' ? 'Alternative: fully encoded' : 'Alternative: readable, with a trailing semicolon', r.altUrl, 'persisted-query-url-alt.txt'));
      bo.appendChild(h('h3', { text: 'Findings' })); bo.appendChild(fl(r.findings));
      bo.appendChild(A.codeBlock('cURL', r.curl, 'call.sh'));
      bo.appendChild(A.codeBlock('fetch', r.fetchCode, 'fetch.js'));
      bo.appendChild(A.codeBlock('Build the URL in code', r.urlBuilder, 'build-url.js', 'Use this if the values come from user input or routes.'));
    });

    /* ---------- check ---------- */
    var cf = document.getElementById('pqCheckForm'), co = document.getElementById('pqCheckOut');
    document.getElementById('pqCheckSample').addEventListener('click', function () { cf.elements.pqUrl.value = 'https://publish-p123-e456.adobeaemcloud.com/graphql/execute.json/wknd/adventures-by-activity;activity=Camping;sort=title/asc'; run(); });
    cf.addEventListener('submit', function (e) { e.preventDefault(); run(); });
    function run() {
      var r = P.parse(cf.elements.pqUrl.value);
      if (r.error) { errors(co, [r.error]); return; }
      co.hidden = false; co.textContent = '';
      var bad = r.findings.filter(function (f) { return f.level === 'error'; }).length, warn = r.findings.filter(function (f) { return f.level === 'warn'; }).length;
      co.appendChild(h('div', { class: 'me-tiles' }, A.stat('Configuration', r.config), A.stat('Query', r.name), A.stat('Variables', r.vars.length), A.stat('Must fix', bad, bad ? 'bad' : 'good'), A.stat('To check', warn, warn ? 'mid' : 'good')));
      if (r.vars.length) co.appendChild(h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' }, h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Variable' }), h('th', { scope: 'col', text: 'Decoded value' }))),
        h('tbody', null, r.vars.map(function (v) { return h('tr', null, h('th', { scope: 'row', text: v.name }), h('td', null, h('code', { text: v.value === '' ? '(empty)' : v.value }))); })))));
      co.appendChild(h('h3', { text: 'Findings' })); co.appendChild(fl(r.findings));
      var fixed = P.build({ host: r.host, config: r.config, name: r.name, vars: r.vars, sort: true, form: 'encoded' });
      if (!fixed.errors.length) co.appendChild(A.codeBlock('Clean, fully encoded URL', fixed.url, 'persisted-query-url.txt', 'The same request, re-encoded with variables in name order.'));
    }

    /* ---------- cache ---------- */
    var kf = document.getElementById('pqCacheForm'), ko = document.getElementById('pqCacheOut'), ke = kf.elements;
    kf.addEventListener('submit', function (e) {
      e.preventDefault();
      var r = P.cache({ host: ke.pqcHost.value, config: ke.pqcConfig.value, name: ke.pqcName.value, query: ke.pqcQuery.value, method: ke.pqcMethod.value, maxAge: ke.pqcMax.value, sMaxAge: ke.pqcS.value, swr: ke.pqcSwr.value, sie: ke.pqcSie.value });
      if (r.errors.length) { errors(ko, r.errors); return; }
      ko.hidden = false; ko.textContent = '';
      ko.appendChild(h('h3', { text: 'Findings' })); ko.appendChild(fl(r.findings));
      ko.appendChild(A.codeBlock('Request body', r.body, 'persist-body.json', 'Adobe documents this shape for the persist.json endpoint.'));
      ko.appendChild(A.codeBlock('cURL', r.curl, 'persist.sh', 'Replace $TOKEN with a valid access token. Never paste a real token into a web page.'));
      if (r.cloudManager) ko.appendChild(A.codeBlock('Or set it for all queries with Cloud Manager environment variables', r.cloudManager, 'cloud-manager-variables.txt', 'Adobe lists these variable names for publish. The values apply to every persisted query in the environment.'));
      var d = P.DEFAULTS;
      ko.appendChild(h('h3', { text: 'Adobe defaults (seconds)' }));
      ko.appendChild(h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' },
        h('thead', null, h('tr', null, ['Instance', 'Browser max-age', 'CDN max-age', 'stale-while-revalidate', 'stale-if-error'].map(function (t) { return h('th', { scope: 'col', text: t }); }))),
        h('tbody', null, ['publish', 'author'].map(function (k) { return h('tr', null, h('th', { scope: 'row', text: k }), h('td', { text: String(d[k].maxAge) }), h('td', { text: String(d[k].sMaxAge) }), h('td', { text: String(d[k].swr) }), h('td', { text: String(d[k].sie) })); })))));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
