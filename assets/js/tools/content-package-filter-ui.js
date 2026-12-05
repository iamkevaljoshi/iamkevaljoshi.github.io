(function (root) {
  'use strict';
  function parse(text) {
    if (!text.trim()) throw new Error('Paste a filter.xml document.');
    if (/<!DOCTYPE/i.test(text)) throw new Error('DOCTYPE declarations are not supported. Remove the declaration before checking.');
    var doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('The XML is not well formed. Check tags, attributes and escaping.');
    var top = doc.documentElement;
    if (!top || top.localName !== 'workspaceFilter' || top.namespaceURI) throw new Error('The document root must be an unnamespaced workspaceFilter element.');
    if (top.getAttribute('version') !== '1.0') throw new Error('workspaceFilter must have version="1.0".');
    var entries = [];
    Array.from(top.children).forEach(function (node) {
      if (node.localName !== 'filter' || node.namespaceURI) throw new Error('Unexpected element inside workspaceFilter: ' + node.tagName + '.');
      var rules = Array.from(node.children).map(function (child) {
        if ((child.localName !== 'include' && child.localName !== 'exclude') || child.namespaceURI) throw new Error('Unexpected filter child: ' + child.tagName + '.');
        return { pattern: child.getAttribute('pattern') };
      });
      entries.push({ root: node.getAttribute('root'), mode: node.getAttribute('mode'), type: node.getAttribute('type'), rules: rules });
    });
    return entries;
  }
  function init() {
    var form = document.getElementById('fpForm');
    if (!form) return;
    var out = document.getElementById('fpOut'), h = root.KJTools.h, A = root.KJA;
    document.getElementById('fpSample').addEventListener('click', function () {
      form.elements.xml.value = '<workspaceFilter version="1.0">\n  <filter root="/content/example" mode="merge_properties"/>\n  <filter root="/content/example/en"/>\n</workspaceFilter>';
      form.elements.other.value = '<workspaceFilter version="1.0">\n  <filter root="/content/example/en"/>\n</workspaceFilter>';
      out.hidden = true;
    });
    form.addEventListener('submit', function (event) {
      event.preventDefault(); out.hidden = false; out.textContent = '';
      try {
        var entries = parse(form.elements.xml.value);
        var other = form.elements.other.value.trim() ? parse(form.elements.other.value) : [];
        var results = root.KJPackageFilter.inspect(entries, form.elements.type.value, other);
        out.appendChild(h('h3', { text: 'Findings for ' + (form.elements.name.value.trim() || 'package') }));
        out.appendChild(results.length ? A.findings(results) : h('p', { text: 'No issues found by these limited checks. Verify with FileVault and test the actual package.' }));
        out.appendChild(h('p', { class: 'muted kt-hint', text: 'Include/exclude patterns and package contents are not evaluated. Overlaps are possible conflicts, not proof of data loss.' }));
      } catch (error) {
        out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: error.message }));
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
