(function (root) {
  'use strict';
  function get(obj, path) {
    if (!/^[A-Za-z0-9_@-]+(?:\.[A-Za-z0-9_@-]+)*$/.test(path)) throw new Error('Field paths must contain dot-separated object keys.');
    return path.split('.').reduce(function (v, key) {
      return v && typeof v === 'object' && !Array.isArray(v) && Object.prototype.hasOwnProperty.call(v, key) ? v[key] : undefined;
    }, obj);
  }
  function inspect(text, idPath, sourcePath) {
    if (!text.trim()) throw new Error('Paste a JSON event.');
    if (text.length > 1000000) throw new Error('The event exceeds 1 MB.');
    var obj;
    try { obj = JSON.parse(text); } catch (e) { throw new Error('The payload is not valid JSON.'); }
    if (!obj || Array.isArray(obj) || typeof obj !== 'object') throw new Error('Use a single event object.');
    var id = get(obj, idPath.trim()), source = get(obj, sourcePath.trim());
    if (typeof id !== 'string' || !id.trim() || typeof source !== 'string' || !source.trim()) throw new Error('The selected ID and source fields must both be non-empty strings.');
    var schema = Object.keys(obj).map(function (key) {
      var value = obj[key];
      return { key: key, type: value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value };
    });
    return { schema: schema, key: JSON.stringify([source, id]), source: source, id: id };
  }
  function simulate(source, id) {
    var events = [
      { source: source, id: id, label: 'Original delivery' },
      { source: source, id: id, label: 'Duplicate delivery' },
      { source: source, id: id + '-illustrative-later', label: 'A distinct, potentially later event arrives' },
      { source: source, id: id + '-illustrative-earlier', label: 'A distinct, potentially earlier event arrives afterwards' }
    ];
    var seen = new Set();
    return events.map(function (event) {
      var key = JSON.stringify([event.source, event.id]), duplicate = seen.has(key);
      if (!duplicate) seen.add(key);
      return { label: event.label, decision: duplicate ? 'Duplicate key: skip a completed effect.' : 'New key: claim atomically; ordering needs a provider-defined version.' };
    });
  }
  var api = { inspect: inspect, simulate: simulate };
  root.KJEventSimulator = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
