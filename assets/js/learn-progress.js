/* Pure helpers for exporting and importing Learn progress (the kj-learn-v1 localStorage value). No DOM, no network. */
(function (root) {
  'use strict';
  var FORMAT = 'kj-learn-progress';
  var MAX_BYTES = 200000;
  var SLUG = /^[a-z0-9][a-z0-9-]{0,80}\/[a-z0-9][a-z0-9-]{0,80}$/;
  var MAX_ENTRIES = 1000;

  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function empty() { return { done: {}, quiz: {}, steps: {} }; }

  /* Build a clean state from untrusted input. Returns { state } or { error }. */
  function sanitise(raw) {
    if (!isObj(raw)) return { error: 'The file does not contain a progress object.' };
    var out = empty(), n = 0, k;
    var sections = ['done', 'quiz', 'steps'];
    for (var s = 0; s < sections.length; s++) {
      var name = sections[s], src = raw[name];
      if (src === undefined) continue;
      if (!isObj(src)) return { error: 'The "' + name + '" section has the wrong shape.' };
      for (k in src) {
        if (!own(src, k)) continue;
        if (!SLUG.test(k)) return { error: 'Unexpected lesson key in "' + name + '".' };
        if (++n > MAX_ENTRIES * 3) return { error: 'The file has too many entries.' };
        var v = src[k];
        if (name === 'done') {
          if (v) out.done[k] = 1;
        } else if (name === 'quiz') {
          if (!isObj(v) || !Number.isInteger(v.score) || !Number.isInteger(v.total) || v.total < 1 || v.total > 50 || v.score < 0 || v.score > v.total) {
            return { error: 'A quiz result has the wrong shape.' };
          }
          out.quiz[k] = { score: v.score, total: v.total };
        } else {
          if (!Array.isArray(v) || v.length > 50) return { error: 'A checklist has the wrong shape.' };
          out.steps[k] = v.map(function (x) { return x ? 1 : 0; });
        }
      }
    }
    if (raw.last !== undefined && raw.last !== null) {
      if (typeof raw.last !== 'string' || !SLUG.test(raw.last)) return { error: 'The "last" value has the wrong shape.' };
      out.last = raw.last;
    }
    return { state: out };
  }

  function serialise(state) {
    var s = sanitise(state || {});
    var data = s.state || empty();
    return JSON.stringify({ format: FORMAT, version: 1, exported: new Date().toISOString(), data: data }, null, 2);
  }

  /* Check text from a file. Accepts the wrapped export or a bare state object. */
  function parse(text) {
    if (typeof text !== 'string') return { error: 'The file could not be read.' };
    if (text.length > MAX_BYTES) return { error: 'The file is too large (limit ' + Math.round(MAX_BYTES / 1000) + ' KB).' };
    var j;
    try { j = JSON.parse(text); } catch (e) { return { error: 'The file is not valid JSON.' }; }
    if (isObj(j) && j.format !== undefined) {
      if (j.format !== FORMAT || j.version !== 1) return { error: 'This is not a Learn progress export, or it is from a newer version.' };
      j = j.data;
    }
    return sanitise(j);
  }

  /* Union of both: done is combined, best quiz score kept, checklist ticks combined. */
  function merge(current, incoming) {
    var a = sanitise(current || {}).state || empty(), b = incoming, out = empty(), k, i;
    for (k in a.done) out.done[k] = 1;
    for (k in b.done) out.done[k] = 1;
    [a.quiz, b.quiz].forEach(function (q) {
      for (k in q) if (!out.quiz[k] || q[k].score > out.quiz[k].score) out.quiz[k] = { score: q[k].score, total: q[k].total };
    });
    [a.steps, b.steps].forEach(function (st) {
      for (k in st) {
        var prev = out.steps[k] || [], len = Math.max(prev.length, st[k].length), row = [];
        for (i = 0; i < len; i++) row.push(prev[i] || st[k][i] ? 1 : 0);
        out.steps[k] = row;
      }
    });
    var last = a.last || b.last; if (last) out.last = last;
    return out;
  }

  function summary(state) {
    return {
      lessons: Object.keys(state.done).length,
      quizzes: Object.keys(state.quiz).length,
      checklists: Object.keys(state.steps).length
    };
  }

  var api = { FORMAT: FORMAT, MAX_BYTES: MAX_BYTES, sanitise: sanitise, serialise: serialise, parse: parse, merge: merge, summary: summary };
  root.KJLearnProgress = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
