const test = require('node:test');
const assert = require('node:assert/strict');
const d = require('../assets/js/tools/dispatcher-tester.js');

const verdict = (rulesText, line) => d.evaluate(d.parseRules(rulesText), d.parseRequest(line)).allowed;

test('single-quoted values are regular expressions', () => {
  const r = '/filter { /0001 { /type "deny" /url "*" } /0002 { /type "allow" /path \'/content/.*\' } }';
  assert.equal(verdict(r, '/content/site/en.html'), true);
  assert.equal(verdict(r, '/apps/site/en.html'), false);
});

test('double-quoted values are globs, not regexes', () => {
  const r = '/filter { /0001 { /type "deny" /url "*" } /0002 { /type "allow" /extension "(css|js)" } }';
  assert.equal(verdict(r, '/a/b.css'), false);   // literal "(css|js)" glob
  const r2 = '/filter { /0001 { /type "deny" /url "*" } /0002 { /type "allow" /url "/content/*.html" } /0003 { /type "allow" /url "/x/?.js" } }';
  assert.equal(verdict(r2, '/content/site/en.html'), true);
  assert.equal(verdict(r2, '/content/siteXhtml'), false);   // "." is literal in a glob
  assert.equal(verdict(r2, '/x/a.js'), true);
  assert.equal(verdict(r2, '/x/ab.js'), false);
});

test('default filter set: deny all, later rules override earlier ones', () => {
  const r = `/filter {
    /0001 { /type "deny" /url "*" }
    /0002 { /type "allow" /url "/content/*" /method "GET" }
    /0003 { /type "allow" /extension '(css|js|png)' /path "/etc.clientlibs/*" }
    /0004 { /type "deny" /selectors '(feed|infinity|tidy)' /extension '(json|xml|html)' }
  }`;
  assert.equal(verdict(r, 'GET /content/site/en.html'), true);
  assert.equal(verdict(r, 'POST /content/site/en.html'), false);
  assert.equal(verdict(r, 'GET /etc.clientlibs/site/main.css'), true);
  assert.equal(verdict(r, 'GET /content/site/en.infinity.json'), false);
  assert.equal(verdict(r, 'GET /system/console'), false);
  assert.equal(d.evaluate(d.parseRules(r), d.parseRequest('GET /content/site/en.infinity.json')).rule.name, '0004');
});

test('no matching rule means allow', () => {
  assert.equal(verdict('/filter { /0001 { /type "deny" /url "/private/*" } }', '/content/a.html'), true);
});

test('request splitting: selectors, extension, suffix, query', () => {
  const q = d.parseRequest('GET /content/site/en.model.tidy.json/a/b?x=1&y=2');
  assert.equal(q.path, '/content/site/en');
  assert.equal(q.selectors, 'model.tidy');
  assert.equal(q.extension, 'json');
  assert.equal(q.suffix, '/a/b');
  assert.equal(q.query, 'x=1&y=2');
});

test('query rules', () => {
  const r = '/filter { /0001 { /type "deny" /url "*" } /0002 { /type "allow" /url "/content/*" } /0003 { /type "deny" /query \'.*debug=true.*\' } }';
  assert.equal(verdict(r, '/content/a.html?debug=true'), false);
  assert.equal(verdict(r, '/content/a.html?x=1'), true);
});

test('comments are ignored', () => {
  assert.equal(d.parseRules('# /0001 { /type "deny" /url "*" }\n/filter { /0002 { /type "deny" /url "*" } }').length, 1);
});

test('security probes: deny-all is clean, allow-all is not, regex allow is honoured', () => {
  assert.ok(d.probe(d.parseRules('/filter { /0001 { /type "deny" /url "*" } /0002 { /type "allow" /path \'/content/site/.*\' } }')).every(p => p.ok));
  assert.ok(d.probe(d.parseRules('/filter { /0001 { /type "allow" /url "*" } }')).some(p => !p.ok));
  const open = d.probe(d.parseRules('/filter { /0001 { /type "deny" /url "*" } /0002 { /type "allow" /url "/content*" } }'));
  assert.ok(open.find(p => p.url.startsWith('/content.infinity.json')).allowed === true);
});

test('lint', () => {
  assert.equal(d.lint([])[0].level, 'error');
  assert.equal(d.lint(d.parseRules('/filter { /0001 { /type "deny" /url "*" } }'))[0].level, 'ok');
});
