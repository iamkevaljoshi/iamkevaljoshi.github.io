(function (root) {
  'use strict';
  function generate(o) {
    ['user', 'folder', 'bundle', 'subservice'].forEach(function (name) {
      if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(o[name] || '')) throw new Error(name + ' must contain only letters, numbers, dots, underscores or hyphens.');
    });
    if (!/^\/(?:[A-Za-z0-9_.:-]+(?:\/[A-Za-z0-9_.:-]+)*)?$/.test(o.path || '') || o.path.split('/').some(function (p) { return p === '.' || p === '..'; })) throw new Error('Use an absolute repository path without empty or dot segments.');
    var privileges = (o.privileges || '').split(',').map(function (p) { return p.trim(); });
    if (!privileges.length || privileges.some(function (p) { return !/^[A-Za-z][A-Za-z0-9_.-]*:[A-Za-z][A-Za-z0-9_.-]*$/.test(p); })) throw new Error('Enter comma-separated namespaced privileges such as jcr:read.');
    var lines = [
      'create service user ' + o.user + ' with forced path system/cq:services/' + o.folder,
      'set principal ACL for ' + o.user,
      '    allow ' + privileges.join(',') + ' on ' + o.path,
      'end'
    ];
    return {
      script: lines.join('\n'),
      config: JSON.stringify({ scripts: [lines.join('\n')] }, null, 2),
      mapping: JSON.stringify({ 'user.mapping': [o.bundle + ':' + o.subservice + '=[' + o.user + ']'] }, null, 2),
      findings: lint(lines.join('\n'))
    };
  }
  function lint(script) {
    if (!script.trim()) throw new Error('Paste a repoinit script to review.');
    var findings = [];
    function warn(text) { findings.push({ level: 'warn', text: text }); }
    var text = script.split(/\r?\n/).filter(function (line) { return !/^\s*#/.test(line); }).join('\n');
    if (/\bjcr:all\b/i.test(text)) warn('jcr:all grants broad privileges. Prefer the least privileges required.');
    if (/\ballow\s+[^\n]+\s+on\s+\/(?:\s|$)/im.test(text)) warn('An allow rule targets the repository root. Restrict its scope where possible.');
    if (/\bset principal ACL\b/i.test(text) && !/create service user[^\n]*with forced path\s+system\/cq:services(?:\/|\s|$)/i.test(text)) warn('Principal ACLs require a supported service-user location. Verify the user exists under system/cq:services; it may be created in another script.');
    if (/\bcreate service user\b/i.test(text) && !/\b(?:set|ensure) (?:principal )?ACL\b/i.test(text)) warn('No ACL directive was found in this script. Verify permissions, including ACLs defined elsewhere.');
    if (/\bpassword\b/i.test(text)) warn('Review the script for credentials. Do not commit passwords in repository configuration.');
    return findings;
  }
  var api = { generate: generate, lint: lint };
  root.KJRepoinit = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
