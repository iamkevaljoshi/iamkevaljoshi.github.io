(function (root) {
  'use strict';
  function init() {
    var form = document.getElementById('tcForm'); if (!form) return;
    var h = root.KJTools.h, A = root.KJA, out = document.getElementById('tcOut');
    form.addEventListener('submit', function (event) {
      event.preventDefault(); out.hidden = false; out.textContent = '';
      try {
        var r = root.KJTagCost.estimate(form.elements.tags.value);
        out.appendChild(h('div', { class: 'me-tiles' }, A.stat('Tags', r.tags.length), A.stat('Estimated transfer KB', r.kb.toLocaleString()), A.stat('Estimated main-thread ms', r.ms.toLocaleString())));
        out.appendChild(h('p', { class: 'muted kt-hint', text: 'Sums only: these are not LCP or INP predictions. Measure actual impact; synchronous or early work may delay rendering, while main-thread work can affect interactions.' }));
        out.appendChild(h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' },
          h('thead', null, h('tr', null, ['Tag', 'Transfer KB', 'Main-thread ms', 'Starting load phase'].map(function (v) { return h('th', { scope: 'col', text: v }); }))),
          h('tbody', null, r.tags.map(function (tag) { return h('tr', null, h('th', { scope: 'row', text: tag.name }), h('td', { text: tag.kb }), h('td', { text: tag.ms }), h('td', { text: tag.phase })); })))));
      } catch (error) { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: error.message })); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
