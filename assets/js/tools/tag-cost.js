(function (root) {
  'use strict';
  var phases = { essential: 'Eager only if required for the initial experience; keep small.', analytics: 'After consent, load lazily or delayed when measurement permits.', marketing: 'After consent, load delayed or on the relevant interaction.', chat: 'Load on interaction or delayed, subject to consent.', other: 'Prefer lazy or delayed; verify dependencies and consent.' };
  function estimate(text) {
    if (!text.trim()) throw new Error('Enter at least one tag.');
    var lines = text.split(/\r?\n/), tags = [], totalKB = 0, totalMs = 0;
    if (lines.length > 200) throw new Error('Use at most 200 lines.');
    lines.forEach(function (line, i) {
      if (!line.trim()) return;
      var fields = line.split('|').map(function (v) { return v.trim(); });
      if (fields.length !== 4 || !fields[0] || !Object.prototype.hasOwnProperty.call(phases, fields[3].toLowerCase())) throw new Error('Line ' + (i + 1) + ': use name | transfer KB | main-thread ms | a supported type.');
      if (!/^\d+(?:\.\d+)?$/.test(fields[1]) || !/^\d+(?:\.\d+)?$/.test(fields[2])) throw new Error('Line ' + (i + 1) + ': KB and milliseconds must be non-negative numbers.');
      var kb = Number(fields[1]), ms = Number(fields[2]);
      if (!Number.isFinite(kb) || !Number.isFinite(ms) || kb > 1000000 || ms > 1000000) throw new Error('Line ' + (i + 1) + ': value exceeds the supported range.');
      var type = fields[3].toLowerCase();
      tags.push({ name: fields[0], kb: kb, ms: ms, phase: phases[type], type: type });
      totalKB += kb; totalMs += ms;
    });
    if (!tags.length) throw new Error('Enter at least one tag.');
    return { tags: tags, kb: totalKB, ms: totalMs };
  }
  var api = { estimate: estimate };
  root.KJTagCost = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
