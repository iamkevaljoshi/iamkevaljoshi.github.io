const test = require('node:test');
const assert = require('node:assert/strict');
const ri = require('../assets/js/tools/repoinit.js');
const input = { user: 'example-reader', folder: 'example', bundle: 'example.core', subservice: 'read', path: '/content/example', privileges: 'jcr:read' };

test('generates parseable repository and mapping configurations', () => {
  const result = ri.generate(input);
  assert.equal(JSON.parse(result.config).scripts[0], result.script);
  assert.deepEqual(JSON.parse(result.mapping)['user.mapping'], ['example.core:read=[example-reader]']);
  assert.match(result.script, /system\/cq:services\/example/);
  assert.deepEqual(result.findings, []);
});

test('rejects injection into script, mapping and path', () => {
  assert.throws(() => ri.generate({ ...input, user: 'x\nend' }), /user/);
  assert.throws(() => ri.generate({ ...input, path: '/content/../apps' }), /absolute repository path/);
  assert.throws(() => ri.generate({ ...input, privileges: 'jcr:read\nend' }), /privileges/);
});

test('warns about broad permissions without treating comments as directives', () => {
  assert.deepEqual(ri.lint('# allow jcr:all on /\ncreate path /content/example'), []);
  const warnings = ri.lint('set ACL for reader\n allow jcr:all on /\nend');
  assert.equal(warnings.length, 2);
});
