(function (root) {
  'use strict';
  var fields = ['assessment', 'code', 'platform', 'testing', 'cutover'];
  function calculate(input) {
    function number(name, min, max) {
      var value = input[name];
      if (value === '' || value == null || !Number.isFinite(Number(value)) || Number(value) < min || Number(value) > max) throw new Error('Enter a valid ' + name + ' value between ' + min + ' and ' + max + '.');
      return Number(value);
    }
    var base = fields.reduce(function (sum, name) { return sum + number(name, 0, 1000000); }, 0);
    var contingency = number('contingency', 0, 1000), team = number('team', 0.1, 10000), focus = number('focus', 1, 100);
    var total = base * (1 + contingency / 100);
    return { base: base, total: total, workingDays: total / (team * focus / 100) };
  }
  function init() {
    var form = document.getElementById('ltsForm'); if (!form) return;
    var out = document.getElementById('ltsOut');
    form.addEventListener('submit', function (event) {
      event.preventDefault(); out.hidden = false; out.textContent = '';
      try {
        var input = {};
        fields.concat(['contingency', 'team', 'focus']).forEach(function (name) { input[name] = form.elements[name].value; });
        var result = calculate(input), h = root.KJTools.h;
        out.appendChild(h('p', { text: 'Base: ' + result.base.toFixed(1) + ' person-days. With contingency: ' + result.total.toFixed(1) + ' person-days.' }));
        out.appendChild(h('p', { text: 'Simple capacity estimate: ' + result.workingDays.toFixed(1) + ' working days (' + (result.workingDays / 5).toFixed(1) + ' five-day weeks).' }));
        out.appendChild(h('p', { class: 'muted kt-hint', text: 'Capacity arithmetic only: assumes work can be fully parallelized. Dependencies, specialist availability, lead times, holidays and elapsed waiting time can extend the schedule.' }));
      } catch (error) { out.appendChild(root.KJTools.h('p', { class: 'pc-error', role: 'alert', text: error.message })); }
    });
  }
  var api = { calculate: calculate };
  root.KJLtsEstimate = api;
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
