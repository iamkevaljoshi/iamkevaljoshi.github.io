const test = require('node:test');
const assert = require('node:assert/strict');
const filter = require('../assets/js/tools/content-package-filter.js');

test('rejects invalid roots and modes and flags deprecated modes', () => {
  const findings = filter.inspect([{ root: 'relative', mode: 'replace' }, { root: '/content/a', mode: 'MERGE' }, { root: '/content/b', mode: 'merge' }], 'content');
  assert.ok(findings.some((f) => f.level === 'error' && f.text.includes('root')));
  assert.ok(findings.some((f) => f.level === 'error' && f.text.includes('unknown import mode')));
  assert.ok(findings.some((f) => f.text.includes('deprecated')));
});

test('reports same-package and cross-package overlaps but not sibling prefixes', () => {
  const findings = filter.inspect([{ root: '/content/site' }, { root: '/content/site/en' }, { root: '/content/sitemap' }], 'content', [{ root: '/content/site/en/home' }]);
  assert.equal(findings.filter((f) => f.text.includes('overlaps filter')).length, 1);
  assert.equal(findings.filter((f) => f.text.includes('other package')).length, 2);
});

test('distinguishes mutable, code, index, and container roots', () => {
  const roots = [{ root: '/apps/example' }, { root: '/content/example' }, { root: '/oak:index/example' }];
  assert.ok(filter.inspect(roots, 'application').some((f) => f.text.includes('both immutable and mutable')));
  assert.ok(filter.inspect(roots, 'content').some((f) => f.text.includes('/oak:index')));
  assert.ok(!filter.inspect([{ root: '/apps/example/install' }], 'container').some((f) => f.level === 'error'));
  assert.ok(filter.inspect([{ root: '/libs/example' }], 'application').some((f) => f.level === 'error'));
});
