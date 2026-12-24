const test = require('node:test');
const assert = require('node:assert/strict');
const O = require('../assets/js/tools/oak-index.js');

test('parseProps reads names, types and flags', () => {
  const r = O.parseProps('jcr:title ordered\ncq:lastModified date ordered\n# comment\n\nfoo bad');
  assert.deepEqual(r.props.map((p) => [p.name, p.type, p.flags.join('+')]), [['jcr:title', 'String', 'ordered'], ['cq:lastModified', 'Date', 'ordered'], ['foo', 'String', 'eq']]);
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0], /Line 5: unknown option "bad"/);
});

test('parseProps caps the number of properties and the input size', () => {
  const many = O.parseProps('p1 eq\n'.repeat(2000));
  assert.equal(many.props.length, 500);
  assert.ok(many.errors.some((e) => /first 500 properties/.test(e)));
  const big = O.parseProps('x '.repeat(100000) + '\nlast');
  assert.ok(big.errors.some((e) => /cut at 100,000 characters/.test(e)));
});

test('parseProps limits the error list and the length of a name', () => {
  const r = O.parseProps('a ' + 'bogus '.repeat(200));
  assert.ok(r.errors.length <= 21);
  assert.ok(O.parseProps('n'.repeat(5000)).props[0].name.length <= 200);
});

test('parseProps copes with non-string input', () => {
  assert.deepEqual(O.parseProps(null), { props: [], errors: [] });
  assert.deepEqual(O.parseProps(undefined).props, []);
});
