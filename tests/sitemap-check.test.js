const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../assets/js/tools/sitemap-check.js');

/* XML parsing uses DOMParser, which node does not have, so the XML path is only checked here for not throwing.
   The text-sitemap path and the date and hreflang rules need no parser. */
test('XML input without a DOMParser reports one error instead of throwing', () => {
  const r = S.validate(S.SAMPLE);
  assert.equal(r.errors, 1);
  assert.match(r.findings.find((f) => f.level === 'error').text, /needs a browser/);
});

test('a plain-text sitemap is read line by line', () => {
  const r = S.validate('https://example.com/a\nhttps://example.com/b\n');
  assert.equal(r.type, 'text');
  assert.equal(r.urls.length, 2);
});

test('checkDate accepts real W3C dates and rejects impossible ones', () => {
  assert.equal(S.checkDate('2026-02-28'), null);
  assert.equal(S.checkDate('2026-02-30'), 'not a real date');
  assert.ok(S.checkDate('yesterday'));
});

test('hreflangProblem accepts ISO codes and rejects words', () => {
  assert.equal(S.hreflangProblem('en-GB'), null);
  assert.equal(S.hreflangProblem('x-default'), null);
  assert.match(S.hreflangProblem('english'), /valid language code/);
});

test('an empty or broken input is an error, not a crash', () => {
  assert.ok(S.validate('').errors >= 1);
  assert.doesNotThrow(() => S.validate('not xml at all'));
  assert.doesNotThrow(() => S.validate('<urlset><url><loc>x</loc></url>'));
});
