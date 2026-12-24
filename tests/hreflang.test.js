const test = require('node:test');
const assert = require('node:assert/strict');
const hl = require('../assets/js/tools/hreflang.js');

const page = (url, alts) => '# ' + url + '\n' + alts.map(([l, h]) => '<link rel="alternate" hreflang="' + l + '" href="' + h + '" />').join('\n');
const run = (t) => hl.check(hl.parse(t));
const levels = (f, level) => f.filter((x) => x.level === level);

test('lowercase region is info, not an error (Google treats hreflang as case-insensitive)', () => {
  const f = run(page('https://s.com/en-gb/', [['en-gb', 'https://s.com/en-gb/'], ['x-default', 'https://s.com/en-gb/']]));
  assert.equal(levels(f, 'error').length, 0);
  assert.ok(levels(f, 'info').some((x) => /usual casing/.test(x.text)));
});

test('numeric regions and 3-letter languages are flagged as unsupported', () => {
  const f = run(page('https://s.com/a/', [['es-419', 'https://s.com/a/'], ['fil', 'https://s.com/a/'], ['x-default', 'https://s.com/a/']]));
  assert.ok(levels(f, 'error').some((x) => /numeric region/.test(x.text)));
  assert.ok(levels(f, 'error').some((x) => /invalid hreflang "fil"/.test(x.text)));
});

test('script subtags and x-default (any case) are accepted', () => {
  const f = run(page('https://s.com/a/', [['zh-Hant', 'https://s.com/a/'], ['X-Default', 'https://s.com/a/']]));
  assert.equal(levels(f, 'error').length, 0);
  assert.equal(levels(f, 'warn').length, 0);
});

test('wrong codes still get a suggestion', () => {
  const f = run(page('https://s.com/a/', [['en-uk', 'https://s.com/a/'], ['en_US', 'https://s.com/b/']]));
  assert.ok(f.some((x) => /en-uk/.test(x.text) && /en-GB/.test(x.detail)));
  assert.ok(f.some((x) => /en_US/.test(x.text) && /en-US/.test(x.detail)));
});

test('URL paths are case-sensitive and trailing slashes matter for return links', () => {
  const t = page('https://S.com/en/', [['en', 'https://s.com/en/'], ['fr', 'https://s.com/fr/'], ['x-default', 'https://s.com/en/']]) + '\n\n' +
    page('https://s.com/fr/', [['fr', 'https://s.com/fr/'], ['en', 'https://s.com/en']]);
  const f = run(t);
  assert.ok(levels(f, 'error').some((x) => /fr\/ doesn't point back|doesn't point back/.test(x.text) || /Missing return link/.test(x.text)), JSON.stringify(f));
});

test('host and scheme are case-insensitive but path case is kept', () => {
  const a = page('https://Example.COM/En/', [['en', 'https://example.com/En/'], ['x-default', 'https://example.com/En/']]);
  assert.equal(levels(run(a), 'error').length, 0);
  const b = page('https://example.com/En/', [['en', 'https://example.com/en/']]);
  assert.ok(run(b).some((x) => /doesn't list itself/.test(x.text)));
});
