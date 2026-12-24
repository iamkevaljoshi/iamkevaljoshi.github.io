(function (root) {
  'use strict';
  function init() {
    var form = document.getElementById('j25Form'); if (!form) return;
    var h = root.KJTools.h, A = root.KJA, out = document.getElementById('j25Out');
    var data = JSON.parse(document.getElementById('j25Data').textContent);
    form.addEventListener('submit', function (event) {
      event.preventDefault(); out.hidden = false; out.textContent = '';
      try {
        var r = root.KJJava25.analyse({ text: form.elements.text.value, javaVersion: form.elements.javaVersion.value }, data);
        var any = form.elements.text.value.trim() || form.elements.javaVersion.value.trim();
        if (!any) out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'Paste some Maven output, a pom.xml or imports, or enter a Java version.' }));
        if (form.elements.text.value.trim()) {
          out.appendChild(h('h2', { text: 'Deprecated packages' }));
          if (r.hits.length) {
            out.appendChild(A.findings(r.hits.map(function (x) {
              var kinds = Object.keys(x.kinds).join(', ');
              return { level: x.set === 'second' ? 'error' : 'warn', text: x.prefix + ' (' + x.note + ')', detail: (x.set === 'second' ? 'Second set, removal due in 2027. ' : 'First set, already enforced since 14 April 2026. ') + 'Found as: ' + kinds + '. Line ' + x.lines.join(', ') + '.' };
            })));
          } else out.appendChild(h('p', { text: 'No listed packages found in this text. This does not cover transitive dependencies you did not paste or code inside compiled jars.' }));
        }
        if (r.javaVersion) { out.appendChild(h('h2', { text: 'Java version file' })); out.appendChild(A.findings([r.javaVersion])); }
        if (r.build.length) { out.appendChild(h('h2', { text: 'Build settings' })); out.appendChild(A.findings(r.build)); }
        out.appendChild(h('h2', { text: 'Timeline, as of ' + data.verified }));
        out.appendChild(h('ul', { class: 'kt-findings' }, r.timeline.map(function (e) {
          return h('li', null, h('strong', { text: e.date }), ' ' + e.label + ' ', h('small', { text: '(' + e.source + '; ' + e.status + ')' }));
        })));
        out.appendChild(h('p', { class: 'muted kt-hint', text: 'Package list and dates verified on ' + data.verified + ' against Adobe\'s deprecation page. Adobe has changed these dates before: re-check them.' }));
      } catch (error) { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: error.message })); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
