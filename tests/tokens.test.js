const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../assets/js/tools/tokens.js');

test('model set has the current Claude and Gemini IDs and a dated price list', () => {
  const ids = T.CLAUDE_MODELS.map((m) => m.id);
  ['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5', 'claude-fable-5-2'].forEach((id) => assert.ok(ids.includes(id), id));
  assert.deepEqual(T.GEMINI_MODELS.map((m) => m.id), ['gemini-3.8-flash', 'gemini-3.5-flash-lite']);
  assert.match(T.PRICES_AS_OF, /^2026-12-24$/);
});

test('Haiku 5.5 switches to the long-prompt price over 100,000 tokens', () => {
  const haiku = T.CLAUDE_MODELS.find((m) => m.id === 'claude-haiku-5-5');
  assert.equal(T.priceFor(haiku, 100000), 0.1);
  assert.equal(T.priceFor(haiku, 100001), 0.5);
  assert.equal(T.cost(200000, T.priceFor(haiku, 200000)), 0.1);
  const opus = T.CLAUDE_MODELS.find((m) => m.id === 'claude-opus-5-6');
  assert.equal(T.priceFor(opus, 900000), 4);
});

test('cost maths', () => {
  assert.equal(T.cost(1000000, 4), 4);
  assert.equal(T.cost(null, 4), null);
  assert.equal(T.cost(10, 0), null);
});
