const test = require('node:test');
const assert = require('node:assert/strict');
const tool = require('../assets/js/tools/tag-cost.js');

test('sums measured values and respects tag types', () => {
  const result = tool.estimate('Consent | 25.5 | 30 | essential\nChat | 120 | 180 | chat');
  assert.equal(result.kb, 145.5);
  assert.equal(result.ms, 210);
  assert.match(result.tags[1].phase, /consent/);
});

test('rejects invalid numbers and unknown types', () => {
  assert.throws(() => tool.estimate('Tag | -1 | 2 | analytics'), /non-negative/);
  assert.throws(() => tool.estimate('Tag | 1 | 2 | unknown'), /supported type/);
  assert.throws(() => tool.estimate(' '), /at least one/);
});
