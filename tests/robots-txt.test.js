const test = require('node:test');
const assert = require('node:assert/strict');
const rb = require('../assets/js/tools/robots-txt.js');

test('crawler list includes the newer agents and the shared training token', () => {
  const ids = rb.CRAWLERS.map((c) => c.id);
  for (const id of ['OAI-AdsBot', 'Google-Agent', 'Meta-ExternalFetcher', 'Amzn-SearchBot', 'Perplexity-User', '__usage_ai-training']) assert.ok(ids.includes(id), id);
});

test('__usage_ai-training is explained as a preference, not an access rule', () => {
  const r = rb.validate('User-agent: *\nDisallow: /private/\n\nUser-agent: __usage_ai-training\nDisallow: /\n');
  const f = r.findings.find((x) => /__usage_ai-training/.test(x.text));
  assert.ok(f);
  assert.equal(f.level, 'info');
  assert.match(f.detail, /not an access rule/);
});

test('named groups ignore the * group (RFC 9309)', () => {
  const r = rb.parse('User-agent: *\nDisallow: /account/\n\nUser-agent: GPTBot\nAllow: /\n');
  assert.equal(r.groups.length, 2);
});
