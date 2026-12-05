(function (root) {
  'use strict';
  var modes = ['replace', 'merge', 'update', 'merge_properties', 'update_properties'];
  function under(path, parent) { return path === parent || parent === '/' || path.indexOf(parent + '/') === 0; }
  function validPath(path) {
    return typeof path === 'string' && /^\/(?:[^/\s\[\]*|]+(?:\/[^/\s\[\]*|]+)*)?$/.test(path) &&
      !path.split('/').some(function (part) { return part === '.' || part === '..'; });
  }
  function category(path) {
    if (under(path, '/apps') || under(path, '/libs')) return 'immutable';
    if (under(path, '/oak:index')) return 'index';
    if (path === '/') return 'all';
    return 'mutable';
  }
  function inspect(entries, type, other) {
    var findings = [], groups = {};
    function add(level, text) { findings.push({ level: level, text: text }); }
    if (!entries.length) add('warn', 'No filter entries were found.');
    entries.forEach(function (entry, i) {
      var label = 'Filter ' + (i + 1), path = entry.root, mode = entry.mode || 'replace';
      if (!validPath(path)) { add('error', label + ': root must be a non-empty absolute JCR path without empty, dot or wildcard segments.'); return; }
      var group = category(path); groups[group] = true;
      if (group === 'all') add('warn', label + ': root / covers the entire repository; verify this is intentional.');
      if (under(path, '/libs')) add('error', label + ': /libs is reserved for Adobe product code; do not modify it.');
      if (!modes.includes(mode)) add('error', label + ': unknown import mode "' + mode + '".');
      else if (mode === 'merge' || mode === 'update') add('warn', label + ': ' + mode + ' is deprecated by FileVault; review ' + mode + '_properties for your package version.');
      else if (mode === 'replace' && group === 'mutable') add('warn', label + ': replace may remove covered repository content absent from the package.');
      if (entry.type && entry.type !== 'cleanup') add('error', label + ': unsupported filter type "' + entry.type + '".');
      if (type === 'application' && group === 'mutable') add('warn', label + ': application packages should not include mutable content roots.');
      if (type === 'content' && (group === 'immutable' || group === 'index')) add('warn', label + ': review this root in a content package; /apps is code and /oak:index deploys with code.');
      if (type === 'container') add('info', label + ': container filter roots can refer to embeds; verify that the package contains no ordinary content nodes.');
      (entry.rules || []).forEach(function (rule, j) {
        if (!rule.pattern) add('error', label + ', rule ' + (j + 1) + ': include/exclude requires a pattern.');
        else if (!/^(\/|\.\*)/.test(rule.pattern)) add('warn', label + ', rule ' + (j + 1) + ': FileVault patterns match full paths and usually start with / or a wildcard.');
      });
      entries.slice(0, i).forEach(function (prior, j) {
        if (validPath(prior.root) && (under(path, prior.root) || under(prior.root, path))) {
          add('warn', label + ' overlaps filter ' + (j + 1) + ' (' + prior.root + '). FileVault uses the first matching filter root; review ordering and patterns.');
        }
      });
      (other || []).forEach(function (entry2) {
        if (validPath(entry2.root) && (under(path, entry2.root) || under(entry2.root, path))) add('warn', label + ' (' + path + ') overlaps the other package root ' + entry2.root + '. Review contents, dependencies and install order.');
      });
    });
    if (groups.immutable && groups.mutable && type !== 'container') add('warn', 'This package has both immutable and mutable roots. Separate code and content for Cloud Service; container embed paths need separate review.');
    return findings;
  }
  var api = { inspect: inspect, validPath: validPath };
  root.KJPackageFilter = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
