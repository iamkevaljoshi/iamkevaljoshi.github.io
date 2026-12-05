/* JSON-LD editor interface. Needs kit.js, aem-kit.js and json-ld.js. */
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;
  function init() {
    var form = document.getElementById('jlForm'); if (!form) return;
    var h = root.KJTools.h, A = root.KJA, L = root.KJJsonLd, out = document.getElementById('jlOut');
    var input = form.elements.jlText, type = form.elements.jlType;
    document.getElementById('jlExample').addEventListener('click', function () {
      input.value = L.example(type.value);
      out.hidden = true; out.textContent = '';
      input.focus();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      out.hidden = false; out.textContent = '';
      var parsed = L.parse(input.value);
      if (parsed.error) {
        out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: parsed.error }));
        return;
      }
      var findings = L.validate(parsed.data);
      var errors = findings.filter(function (f) { return f.level === 'error'; }).length;
      var warnings = findings.filter(function (f) { return f.level === 'warn'; }).length;
      out.appendChild(h('div', { class: 'me-tiles' }, A.stat('Errors', errors, errors ? 'bad' : 'good'), A.stat('Warnings', warnings, warnings ? 'mid' : 'good')));
      out.appendChild(h('h3', { text: 'Findings' }));
      out.appendChild(findings.length ? A.findings(findings) : h('p', { text: 'No issues found by these limited checks. Verify the markup against the visible page and official validators.' }));
      if (errors) { out.appendChild(h('p', { class: 'pc-error', text: 'Fix the errors before generating output.' })); return; }
      out.appendChild(A.codeBlock('JSON-LD', JSON.stringify(parsed.data, null, 2), 'structured-data.json', 'JSON only. To embed it in HTML, use the safely escaped script below.'));
      out.appendChild(A.codeBlock('Static HTML / AEM HTL snippet', L.script(parsed.data), 'structured-data.html', 'Static content only. Dynamic HTL needs a separately reviewed, safely serialized server-side implementation.'));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
