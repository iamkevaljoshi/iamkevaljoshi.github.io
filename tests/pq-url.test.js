const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../assets/js/tools/pq-url.js');

test('strict() encodes the characters encodeURIComponent leaves alone', () => {
  assert.equal(P.strict("a!'()*b"), 'a%21%27%28%29%2Ab');
  assert.equal(P.strict('a b/c'), 'a%20b%2Fc');
});

test('build: encoded form, trailing form and an author-host warning', () => {
  const b = P.build({ host: 'author.example.com', config: 'wknd', name: 'q', vars: [{ name: 'a', value: 'x y(1)' }] });
  assert.deepEqual(b.errors, []);
  assert.equal(b.url, 'https://author.example.com/graphql/execute.json/wknd/q%3Ba%3Dx%20y%281%29');
  assert.equal(b.altUrl, 'https://author.example.com/graphql/execute.json/wknd/q;a=x%20y%281%29;');
  assert.ok(b.findings.some((f) => /author host/.test(f.text)));
});

test('build: missing names, credentials in the host and bad characters are errors', () => {
  assert.ok(P.build({ host: '', config: '', name: '' }).errors.length >= 2);
  assert.ok(P.build({ host: 'https://user:pw@example.com', config: 'a', name: 'b' }).errors.some((e) => /credentials|user name/i.test(e)));
  assert.ok(P.build({ host: 'example.com', config: 'a b', name: 'q' }).errors.length >= 1);
});

test('parse: decodes variables, rejects empty and oversized input', () => {
  const p = P.parse('/graphql/execute.json/wknd/q;a=x%20y');
  assert.equal(p.config, 'wknd');
  assert.equal(p.name, 'q');
  assert.deepEqual(p.vars, [{ name: 'a', value: 'x y' }]);
  assert.ok(P.parse('').error);
  assert.match(P.parse('/' + 'a'.repeat(30000)).error, /20,000/);
});

test('cache: negative, fractional and over-a-year values are rejected', () => {
  assert.ok(P.cache({ maxAge: -1 }).errors.length);
  assert.ok(P.cache({ maxAge: 1.5 }).errors.length);
  assert.ok(P.cache({ maxAge: 99999999 }).errors.length);
});
