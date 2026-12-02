/* OSGi configuration generator and checker for AEM as a Cloud Service: interface. Needs kit.js, aem-kit.js and osgi-config.js. Nothing is uploaded. */
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;

  var LINT_SAMPLE = '{\n  "datasource.name": "orders-db",\n  "jdbc.driver.class": "org.postgresql.Driver",\n  "jdbc.connection.uri": "jdbc:postgresql://$[env:AEM_PROXY_HOST;default=proxy.tunnel]:30001/orders",\n  "jdbc.username": "app_user",\n  "jdbc.password": "s3cr3t-value",\n  "pool.size": 20,\n  "api.url": "$[env:ORDERS_API]"\n}';

  function init() {
    var tabGen = document.getElementById('ocTabGen'); if (!tabGen) return;
    var h = root.KJTools.h, O = root.KJOsgi;
    var tabs = [tabGen, document.getElementById('ocTabLint')], panels = [document.getElementById('ocPanelGen'), document.getElementById('ocPanelLint')];
    function select(i, focus) { tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i ? 'true' : 'false'); t.tabIndex = k === i ? 0 : -1; panels[k].hidden = k !== i; }); if (focus) tabs[i].focus(); }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i); });
      t.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); select((i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length, true); } });
    });
    select(0);

    /* rules table */
    document.getElementById('ocRules').appendChild(h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' },
      h('thead', null, h('tr', null, ['Rule', 'Severity', 'What it checks', 'Where it comes from'].map(function (t) { return h('th', { scope: 'col', text: t }); }))),
      h('tbody', null, O.RULES.map(function (r) { return h('tr', null, h('th', { scope: 'row', text: r[0] }), h('td', { text: r[1] }), h('td', { text: r[2] }), h('td', { text: r[3] })); })))));

    function pill(level) { return h('span', { class: 'pc-pill' + (level === 'info' ? ' pc-info' : ''), text: level === 'error' ? 'Fix' : level === 'warn' ? 'Check' : 'Note' }); }
    var liClass = { error: 'pc-f-critical', warn: 'pc-f-warn', info: '' };
    function renderFindings(list) {
      if (!list.length) return h('p', { text: 'No findings. The checks that apply all passed.' });
      return h('ul', { class: 'kt-findings' }, list.map(function (f) { return h('li', { class: liClass[f.level] || '' }, pill(f.level), ' ', h('strong', { text: f.rule }), ' ', f.message, f.where ? h('small', { text: f.where }) : null); }));
    }

    /* ---------- generator form ---------- */
    var form = document.getElementById('ocForm'), el = form.elements, rowsBox = document.getElementById('ocRows'), out = document.getElementById('ocOut');
    var presetSel = el.ocPreset;
    Object.keys(O.PRESETS).forEach(function (k) { presetSel.appendChild(h('option', { value: k, text: O.PRESETS[k].label })); });

    var folderBox = document.getElementById('ocFolders');
    O.FOLDERS.forEach(function (f) {
      var id = 'ocF_' + f.replace(/\./g, '_');
      folderBox.appendChild(h('label', { class: 'oc-check', for: id }, h('input', { type: 'checkbox', id: id, name: 'ocFolder', value: f, checked: f === 'config' ? true : null }), ' ', h('code', { text: f })));
    });

    function addRow(p) {
      p = p || { key: '', type: 'String', value: '' };
      var key = h('input', { type: 'text', 'aria-label': 'Property name', spellcheck: 'false', value: p.key || '' });
      var type = h('select', { 'aria-label': 'Value type' }, O.TYPES.map(function (t) { return h('option', { value: t, text: t === 'Secret' ? 'Secret placeholder' : t === 'Env' ? 'Env placeholder' : t, selected: t === p.type ? true : null }); }));
      var val = h('textarea', { rows: '1', 'aria-label': 'Value', spellcheck: 'false' }); val.value = p.value || '';
      var nm = h('input', { type: 'text', 'aria-label': 'Variable name', spellcheck: 'false', placeholder: 'VARIABLE_NAME', value: p.name || '' });
      var df = h('input', { type: 'text', 'aria-label': 'Default value', spellcheck: 'false', placeholder: 'default (optional)', value: p.def || '' });
      var rm = h('button', { type: 'button', class: 'btn ghost pc-sm', text: 'Remove', 'aria-label': 'Remove this property' });
      var row = h('div', { class: 'oc-row' }, key, type, val, nm, df, rm);
      function sync() {
        var t = type.value; nm.hidden = !(t === 'Secret' || t === 'Env'); df.hidden = t !== 'Env' && t !== 'Secret';
        val.hidden = t === 'Secret'; val.rows = t === 'String[]' ? 3 : 1; val.placeholder = t === 'String[]' ? 'one item per line' : t === 'Env' ? 'default value (becomes ;default=)' : t === 'Boolean' ? 'true or false' : '';
        df.placeholder = t === 'Secret' ? 'leave empty (a secret default would be stored in Git)' : 'default (optional)';
        df.hidden = t === 'Env' || t === 'Secret' ? t === 'Env' : true;
      }
      type.addEventListener('change', sync); rm.addEventListener('click', function () { row.remove(); });
      row._get = function () { var t = type.value, o = { key: key.value, type: t, value: val.value, name: nm.value.trim() }; if (t === 'Env') { o.value = ''; o.def = val.value; o.value = val.value; } if (t === 'Secret') o.def = df.value; return o; };
      sync(); rowsBox.appendChild(row); return row;
    }
    function props() { return Array.prototype.map.call(rowsBox.children, function (r) { return r._get(); }); }
    function loadPreset(k) {
      var pr = O.PRESETS[k]; el.ocPid.value = pr.pid; el.ocFactory.checked = !!pr.factory; el.ocName.value = pr.name || ''; syncFactory();
      rowsBox.textContent = ''; pr.props.forEach(function (p) { addRow(p); });
    }
    function syncFactory() { el.ocName.disabled = !el.ocFactory.checked; el.ocSep.disabled = !el.ocFactory.checked; }
    presetSel.addEventListener('change', function () { loadPreset(presetSel.value); });
    el.ocFactory.addEventListener('change', syncFactory);
    document.getElementById('ocAdd').addEventListener('click', function () { addRow().querySelector('input').focus(); });
    loadPreset('custom');

    form.addEventListener('submit', function (e) {
      e.preventDefault(); out.hidden = false; out.textContent = '';
      var folders = Array.prototype.filter.call(form.querySelectorAll('input[name=ocFolder]'), function (c) { return c.checked; }).map(function (c) { return c.value; });
      if (!folders.length) { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'Choose at least one config folder.' })); return; }
      var r = O.describe({ app: el.ocApp.value.trim() || 'myapp', pid: el.ocPid.value.trim(), factory: el.ocFactory.checked, name: el.ocName.value.trim(), sep: el.ocSep.value, folders: folders, props: props() });
      var errs = r.findings.filter(function (f) { return f.level === 'error'; }).length, warns = r.findings.filter(function (f) { return f.level === 'warn'; }).length;
      out.appendChild(h('div', { class: 'me-tiles' }, KJA.stat('Files', r.files.length), KJA.stat('Must fix', errs, errs ? 'bad' : 'good'), KJA.stat('To check', warns, warns ? 'mid' : 'good')));
      out.appendChild(h('h3', { text: 'Findings' })); out.appendChild(renderFindings(r.findings));
      out.appendChild(h('h3', { text: 'Files' }));
      r.files.forEach(function (f) { out.appendChild(KJA.codeBlock(f.folder, f.content, f.name, f.path)); });
      var cli = O.cliCommands(r.vars);
      if (cli) { out.appendChild(h('h3', { text: 'Set the variables for each environment' })); out.appendChild(KJA.codeBlock('Cloud Manager CLI', cli, 'set-variables.sh', 'Secret variables are set per environment and never stored in Git. After you set a variable, the author and publish services restart and pick it up, which typically takes a few minutes.')); }
      out.appendChild(h('p', { class: 'muted', text: 'Place each file in the matching folder of your ui.config module. The folder is the run mode target: only the folder with the most matching run modes applies, and it replaces the whole PID.' }));
    });

    /* ---------- lint ---------- */
    var lf = document.getElementById('ocLintForm'), lo = document.getElementById('ocLintOut');
    document.getElementById('ocLintSample').addEventListener('click', function () {
      lf.elements.ocLintText.value = LINT_SAMPLE; lf.elements.ocLintName.value = 'com.day.commons.datasource.jdbcpool.JdbcPoolService~orders-db.cfg.json'; lf.elements.ocLintFolder.value = 'config.prod'; runLint();
    });
    lf.addEventListener('submit', function (e) { e.preventDefault(); runLint(); });
    function runLint() {
      lo.hidden = false; lo.textContent = '';
      var t = lf.elements.ocLintText.value; if (!t.trim()) { lo.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'Paste the contents of a .cfg.json file first.' })); return; }
      var r = O.lintFile(t, lf.elements.ocLintName.value, lf.elements.ocLintFolder.value);
      var errs = r.findings.filter(function (f) { return f.level === 'error'; }).length, warns = r.findings.filter(function (f) { return f.level === 'warn'; }).length;
      lo.appendChild(h('div', { class: 'me-tiles' }, KJA.stat('Must fix', errs, errs ? 'bad' : 'good'), KJA.stat('To check', warns, warns ? 'mid' : 'good'), KJA.stat('PID read', r.pid || '-'), KJA.stat('Factory', r.pid ? (r.factory ? 'Yes' : 'No') : '-')));
      lo.appendChild(h('h3', { text: 'Findings' })); lo.appendChild(renderFindings(r.findings));
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
