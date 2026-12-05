const test = require('node:test');
const assert = require('node:assert/strict');
const tool = require('../assets/js/tools/event-simulator.js');

test('extracts nested identifiers without ambiguous concatenation', () => {
  const result = tool.inspect('{"event":{"id":"a:b","source":"c"},"data":null}', 'event.id', 'event.source');
  assert.equal(result.key, '["c","a:b"]');
  assert.deepEqual(result.schema, [{ key: 'event', type: 'object' }, { key: 'data', type: 'null' }]);
});

test('rejects invalid payloads and missing identifiers', () => {
  assert.throws(() => tool.inspect('{', 'id', 'source'), /valid JSON/);
  assert.throws(() => tool.inspect('[]', 'id', 'source'), /single event/);
  assert.throws(() => tool.inspect('{"id":"a"}', 'id', 'source'), /non-empty strings/);
  assert.throws(() => tool.inspect('{}', 'id[0]', 'source'), /Field paths/);
});

test('simulates duplicate and distinct out-of-order events independently', () => {
  const steps = tool.simulate('source', 'id');
  assert.match(steps[0].decision, /New key/);
  assert.match(steps[1].decision, /Duplicate key/);
  assert.match(steps[2].decision, /ordering/);
  assert.match(steps[3].decision, /ordering/);
});
