(function (root) {
  'use strict';
  function init() {
    var box = document.getElementById('dlTool'); if (!box) return;
    var D = root.KJDeadlines, h = root.KJTools.h;
    var events = D.normalise(JSON.parse(document.getElementById('dlData').textContent));
    var byId = {}; events.forEach(function (e) { byId[e.id] = e; });
    var rows = Array.prototype.slice.call(box.querySelectorAll('tr[data-id]'));
    var state = { cats: [], upcomingOnly: false };
    var today = D.localDay(new Date());
    var controls = document.getElementById('dlControls'), status = document.getElementById('dlStatus'), empty = document.getElementById('dlEmpty');
    var chipBox = h('div', { class: 'dl-chips', role: 'group', 'aria-label': 'Filter by category' });
    function chip(label, cat) {
      return h('button', { type: 'button', class: 'dl-chip', 'aria-pressed': 'false', 'data-cat': cat, text: label, onclick: function (ev) {
        if (cat === '') state.cats = []; else { var i = state.cats.indexOf(cat); if (i < 0) state.cats.push(cat); else state.cats.splice(i, 1); }
        render();
      } });
    }
    chipBox.appendChild(chip('All', ''));
    D.categoriesIn(events).forEach(function (c) { chipBox.appendChild(chip(c, c)); });
    var upcoming = h('input', { type: 'checkbox', id: 'dlUpcoming', onchange: function (ev) { state.upcomingOnly = ev.target.checked; render(); } });
    var reminder = h('select', { id: 'dlReminder' }, [['0', 'No reminder'], ['7', '7 days before'], ['14', '14 days before'], ['30', '30 days before']].map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
    controls.appendChild(chipBox);
    controls.appendChild(h('label', { class: 'dl-check' }, upcoming, ' Upcoming only'));
    controls.hidden = false;
    var exportBox = document.getElementById('dlExport'); exportBox.hidden = false;
    exportBox.appendChild(h('label', { class: 'dl-check' }, 'Reminder: ', reminder));
    exportBox.appendChild(h('button', { type: 'button', class: 'btn solid', text: 'Download .ics', onclick: function () {
      var shown = D.filterEvents(events, { categories: state.cats, upcomingOnly: state.upcomingOnly, today: today });
      var ics = D.buildIcs(shown, { reminderDays: Number(reminder.value), now: Date.now() });
      root.KJTools.download(ics, 'aem-deadlines.ics', 'text/calendar');
    } }));
    function render() {
      var shown = D.filterEvents(events, { categories: state.cats, upcomingOnly: state.upcomingOnly, today: today });
      var ids = {}; shown.forEach(function (e) { ids[e.id] = true; });
      rows.forEach(function (tr) {
        var e = byId[tr.getAttribute('data-id')];
        tr.hidden = !ids[tr.getAttribute('data-id')];
        var cell = tr.querySelector('.dl-days');
        if (e && cell) { var n = D.daysRemaining(e, today); cell.textContent = D.describeDays(n); tr.classList.toggle('dl-past', n !== null && n < 0); }
      });
      Array.prototype.forEach.call(chipBox.children, function (b) {
        var c = b.getAttribute('data-cat');
        b.setAttribute('aria-pressed', String(c === '' ? state.cats.length === 0 : state.cats.indexOf(c) >= 0));
      });
      empty.hidden = shown.length > 0;
      status.textContent = shown.length + ' of ' + events.length + ' events shown.';
    }
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
