const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../assets/js/tools/header-inspector.js');

test('parseDirectives handles quotes, flags and case', () => {
  const r = H.parseDirectives('Max-Age=60, s-maxage="3600", no-store');
  assert.equal(r.has['max-age'], '60');
  assert.equal(r.has['s-maxage'], '3600');
  assert.equal(r.has['no-store'], true);
});

test('analyseCsp flags unsafe-inline and wildcard script sources', () => {
  const r = H.analyseCsp(["default-src 'self'; script-src 'unsafe-inline' *"]);
  const t = r.issues.map((i) => i.text).join('\n');
  assert.match(t, /unsafe-inline/);
  assert.match(t, /any host/);
  assert.equal(r.capped, false);
  assert.equal(r.strongScripts, false);
});

test('analyseCsp analyses at most 50 policies and says so', () => {
  const r = H.analyseCsp(Array(80).fill("default-src 'self'"));
  assert.equal(r.policies, 50);
  assert.equal(r.total, 80);
  assert.equal(r.capped, true);
  assert.ok(r.issues.some((i) => /first 50 were analysed/.test(i.text)));
});

test('analyseCsp copes with one very large header without a stack overflow', () => {
  const big = "script-src 'self' " + 'https://a.example.com '.repeat(200000);
  const t = Date.now();
  const r = H.analyseCsp([big]);
  assert.ok(Date.now() - t < 4000);
  assert.equal(r.policies, 1);
});

test('parseDirectives and analyseCsp accept empty and odd input', () => {
  assert.doesNotThrow(() => H.parseDirectives(''));
  assert.doesNotThrow(() => H.analyseCsp([]));
  assert.doesNotThrow(() => H.analyseCsp(undefined));
});
