const test = require('node:test');
const assert = require('node:assert/strict');
const ll = require('../assets/js/tools/llms-txt.js');

test('H1 alone is valid: missing links is a warning, not an error', () => {
  const f = ll.validate('# Site\n> Summary line.\n');
  assert.equal(f.filter((x) => x.level === 'error').length, 0);
  assert.ok(f.some((x) => x.level === 'warn' && /No links/.test(x.text)));
});

test('links without a note are accepted', () => {
  const f = ll.validate('# Site\n> Summary.\n\n## Docs\n\n- [Guide](https://example.com/guide)\n');
  assert.equal(f.filter((x) => x.level === 'error' || x.level === 'warn').length, 0);
});

test('badly formed list items are a warning', () => {
  const f = ll.validate('# Site\n> Summary.\n\n## Docs\n\n- Guide at https://example.com\n- [Ok](https://example.com/a)\n');
  assert.ok(f.some((x) => x.level === 'warn' && /list item/.test(x.text)));
  assert.equal(f.filter((x) => x.level === 'error').length, 0);
});

test('a missing H1 is still an error', () => {
  assert.ok(ll.validate('Just text\n').some((x) => x.level === 'error'));
});
