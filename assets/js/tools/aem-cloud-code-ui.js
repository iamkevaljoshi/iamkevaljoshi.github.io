(function (root) {
  'use strict';
  function init() {
    var form = document.getElementById('ccForm'); if (!form) return;
    var h = root.KJTools.h, A = root.KJA, out = document.getElementById('ccOut');
    form.addEventListener('submit', function (event) {
      event.preventDefault(); out.hidden = false; out.textContent = '';
      try {
        var result = root.KJCloudCode.check(form.elements.code.value);
        out.appendChild(result.length ? A.findings(result) : h('p', { text: 'No listed patterns found. This does not establish that the snippet is Cloud Service compatible or secure.' }));
        out.appendChild(h('p', { class: 'muted kt-hint', text: 'Textual patterns can miss problems or match comments and strings. Inspect each result in context.' }));
      } catch (error) { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: error.message })); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
