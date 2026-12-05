(function (root) {
  'use strict';
  function init() {
    var form = document.getElementById('anForm'); if (!form) return;
    var h = root.KJTools.h, A = root.KJA, tool = root.KJAdrNfr, out = document.getElementById('anOut');
    tool.catalogue.forEach(function (item) {
      var checkbox = h('input', { type: 'checkbox', name: 'nfr', value: item.id });
      document.getElementById('anChoices').appendChild(h('label', { class: 'pc-field' }, h('span', null, checkbox, ' ', item.label), h('small', { text: item.text })));
    });
    form.addEventListener('submit', function (event) {
      event.preventDefault(); out.hidden = false; out.textContent = '';
      try {
        var e = form.elements, selected = Array.from(form.querySelectorAll('input[name=nfr]:checked')).map(function (v) { return v.value; });
        var markdown = tool.build({ title: e.title.value, status: e.status.value, date: e.date.value, owners: e.owners.value, context: e.context.value, options: e.options.value, decision: e.decision.value, consequences: e.consequences.value }, selected);
        out.appendChild(A.codeBlock('ADR and selected NFRs', markdown, 'architecture-decision.md'));
      } catch (error) { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: error.message })); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
