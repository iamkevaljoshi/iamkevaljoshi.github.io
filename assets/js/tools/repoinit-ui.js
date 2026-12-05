(function (root) {
  'use strict';
  function init() {
    var form = document.getElementById('riForm'); if (!form) return;
    var h = root.KJTools.h, A = root.KJA, out = document.getElementById('riOut'), lintOut = document.getElementById('riLintOut');
    form.addEventListener('submit', function (event) {
      event.preventDefault(); out.hidden = false; out.textContent = '';
      try {
        var e = form.elements, r = root.KJRepoinit.generate({ user: e.user.value.trim(), folder: e.folder.value.trim(), bundle: e.bundle.value.trim(), subservice: e.subservice.value.trim(), path: e.path.value.trim(), privileges: e.privileges.value.trim() });
        if (r.findings.length) out.appendChild(A.findings(r.findings));
        out.appendChild(A.codeBlock('Repoinit script', r.script, 'repoinit.txt'));
        out.appendChild(A.codeBlock('RepositoryInitializer .cfg.json', r.config, 'org.apache.sling.jcr.repoinit.RepositoryInitializer~' + e.user.value.trim() + '.cfg.json'));
        out.appendChild(A.codeBlock('Service user mapping .cfg.json', r.mapping, 'org.apache.sling.serviceusermapping.impl.ServiceUserMapperImpl.amended~' + e.user.value.trim() + '.cfg.json'));
        out.appendChild(h('p', { class: 'muted kt-hint', text: 'Review paths, privileges, filenames and run modes before deploying. Test the service resolver and verify access on your target AEM version.' }));
      } catch (error) { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: error.message })); }
    });
    document.getElementById('riLintForm').addEventListener('submit', function (event) {
      event.preventDefault(); lintOut.hidden = false; lintOut.textContent = '';
      try {
        var results = root.KJRepoinit.lint(event.currentTarget.elements.script.value);
        lintOut.appendChild(results.length ? A.findings(results) : h('p', { text: 'No issues found by these limited pattern checks. This is not a repoinit syntax or permission validator.' }));
      } catch (error) { lintOut.appendChild(h('p', { class: 'pc-error', role: 'alert', text: error.message })); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
