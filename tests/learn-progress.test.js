const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../assets/js/learn-progress.js');

const sample = { done: { 'eds/what-is-eds': 1 }, quiz: { 'eds/what-is-eds': { score: 3, total: 4 } }, steps: { 'eds/what-is-eds': [1, 0, 1] }, last: 'eds/what-is-eds' };

test('export then import round-trips the state', () => {
  const res = P.parse(P.serialise(sample));
  assert.deepEqual(res.state, sample);
});

test('a bare state object is accepted', () => {
  assert.deepEqual(P.parse(JSON.stringify(sample)).state, sample);
});

test('rejects invalid JSON, wrong format, oversize and bad shapes', () => {
  assert.match(P.parse('{nope').error, /valid JSON/);
  assert.match(P.parse(JSON.stringify({ format: 'other', version: 1 })).error, /not a Learn progress/);
  assert.match(P.parse('x'.repeat(P.MAX_BYTES + 1)).error, /too large/);
  assert.ok(P.parse('[]').error);
  assert.ok(P.parse(JSON.stringify({ quiz: { 'eds/a': { score: 5, total: 4 } } })).error);
  assert.ok(P.parse('{"done":{"__proto__":1}}').error);
  assert.ok(P.parse(JSON.stringify({ done: { '../x/y': 1 } })).error);
  assert.ok(P.parse(JSON.stringify({ steps: { 'eds/a': 'yes' } })).error);
  assert.ok(P.parse(JSON.stringify({ last: '<script>' })).error);
});

test('does not pollute prototypes', () => {
  P.parse('{"done":{"__proto__":{"x":1}},"constructor":{"prototype":{"y":1}}}');
  assert.equal({}.x, undefined);
  assert.equal({}.y, undefined);
});

test('merge unions lessons, keeps best quiz score and combines ticks', () => {
  const a = { done: { 'eds/a': 1 }, quiz: { 'eds/a': { score: 2, total: 4 } }, steps: { 'eds/a': [1, 0] } };
  const b = P.parse(JSON.stringify({ done: { 'eds/b': 1 }, quiz: { 'eds/a': { score: 4, total: 4 } }, steps: { 'eds/a': [0, 1, 1] } })).state;
  const m = P.merge(a, b);
  assert.deepEqual(Object.keys(m.done).sort(), ['eds/a', 'eds/b']);
  assert.equal(m.quiz['eds/a'].score, 4);
  assert.deepEqual(m.steps['eds/a'], [1, 1, 1]);
});

test('summary counts entries', () => {
  assert.deepEqual(P.summary(sample), { lessons: 1, quizzes: 1, checklists: 1 });
});
