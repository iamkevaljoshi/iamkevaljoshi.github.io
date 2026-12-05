(function (root) {
  'use strict';
  var rules = [
    { pattern: /\bgetAdministrativeResourceResolver\s*\(/, text: 'Administrative resolver: replace with a narrowly scoped service user and service resolver.' },
    { pattern: /\b(?:new\s+Thread|Executors\s*\.\s*new\w*ThreadPool|new\s+Timer)\s*\(/, text: 'Thread or timer creation: review lifecycle, pod recycling and whether managed Sling Jobs are more appropriate.' },
    { pattern: /\b(?:new\s+File|Files\s*\.(?:write|createFile|createTempFile)|FileOutputStream)\s*\(/, text: 'Local filesystem access: confirm temporary files are disposable and not shared or relied on across instances.' },
    { pattern: /\b(?:scheduler\.expression|ScheduledExecutorService|org\.apache\.sling\.commons\.scheduler)\b/, text: 'Scheduler usage: review multiple instances, overlapping deployments and whether resumable Sling Jobs are needed.' },
    { pattern: /\bsling:OsgiConfig\b/, text: 'Legacy sling:OsgiConfig: review migration to .cfg.json and Cloud Service run modes.' },
    { pattern: /\bgetServiceResourceResolver\s*\(/, text: 'Service resolver: verify the subservice mapping and least-privilege ACLs, and close the resolver. This check cannot prove the mapping is missing.' }
  ];
  function check(text) {
    if (!text.trim()) throw new Error('Paste a Java or configuration snippet.');
    if (text.length > 1000000) throw new Error('The snippet exceeds 1 MB. Check a smaller excerpt.');
    var lines = text.split(/\r?\n/), findings = [];
    lines.forEach(function (line, i) {
      rules.forEach(function (rule) { if (rule.pattern.test(line)) findings.push({ level: 'warn', text: 'Line ' + (i + 1) + ': ' + rule.text }); });
    });
    return findings;
  }
  var api = { check: check };
  root.KJCloudCode = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
