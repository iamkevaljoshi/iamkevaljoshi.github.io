/* Tools index: category chips and a search box. Everything runs in the browser. Without JavaScript the controls stay hidden
   and every tool is listed. */
(function () {
  'use strict';
  var box = document.getElementById('toolFilters'), list = document.getElementById('toolList');
  if (!box || !list) return;
  var cards = Array.prototype.slice.call(list.querySelectorAll('.tool-card'));
  var chips = Array.prototype.slice.call(box.querySelectorAll('.tool-chip'));
  var input = document.getElementById('toolSearch'), status = document.getElementById('toolStatus'), empty = document.getElementById('toolEmpty');
  var count = document.getElementById('toolsCount');
  var text = cards.map(function (c) { return (c.getAttribute('data-cat') + ' ' + c.textContent).toLowerCase().replace(/\s+/g, ' '); });
  var cat = '';

  function apply(announce) {
    var terms = input.value.toLowerCase().split(/\s+/).filter(Boolean), shown = 0;
    cards.forEach(function (c, i) {
      var ok = (!cat || c.getAttribute('data-cat') === cat) && terms.every(function (t) { return text[i].indexOf(t) > -1; });
      c.hidden = !ok;
      if (ok) shown++;
    });
    empty.hidden = shown !== 0;
    var msg = shown === cards.length ? 'Showing all ' + cards.length + ' tools.' : 'Showing ' + shown + ' of ' + cards.length + ' tools.';
    if (count) count.textContent = shown === cards.length ? cards.length + ' tools so far' : shown + ' of ' + cards.length + ' tools';
    status.textContent = announce ? msg : '';
  }
  chips.forEach(function (b) {
    b.addEventListener('click', function () {
      cat = b.getAttribute('data-cat') || '';
      chips.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      apply(true);
    });
  });
  var t = null;
  input.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { apply(true); }, 200); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Escape' && input.value) { input.value = ''; apply(true); } });
  box.hidden = false;
})();
