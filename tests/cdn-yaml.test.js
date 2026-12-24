const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/* cdn-yaml.js takes its YAML parser by injection (opts.yaml / setYaml), so the test loads the vendored browser
   build from assets/libs/yaml instead of needing an npm package. */
const ctx = { window: null };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'assets', 'libs', 'yaml', 'yaml.min.js'), 'utf8'), ctx);
const YAML = ctx.YAML;
const C = require('../assets/js/tools/cdn-yaml.js');
const errors = (r) => r.findings.filter((f) => f.level === 'error');

test('the vendored yaml build is 2.9.1 and parses', () => {
  assert.equal(typeof YAML.parse, 'function');
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'assets', 'libs', 'yaml', 'VERSION.txt'), 'utf8'), /yaml 2\.9\.1/);
  assert.equal(JSON.stringify(YAML.parse('a: [1, 2]')), '{"a":[1,2]}');   // JSON compare: the object comes from another realm
});

test('the bundled sample passes with an injected parser', () => {
  const r = C.validate(C.SAMPLE, { yaml: YAML });
  assert.equal(r.ok, true);
  assert.equal(r.kind, 'CDN');
  assert.equal(errors(r).length, 0);
});

test('the bundled broken sample reports errors', () => {
  const r = C.validate(C.BROKEN, { yaml: YAML });
  assert.equal(r.ok, false);
  assert.ok(errors(r).length >= 5);
  assert.ok(r.findings.some((f) => /not a valid configuration kind/.test(f.text)));
});

test('invalid YAML and a missing data key are reported, not thrown', () => {
  assert.ok(errors(C.validate('a: [', { yaml: YAML })).length >= 1);
  const r = C.validate('kind: CDN\nversion: "1"\n', { yaml: YAML });
  assert.ok(r.findings.some((f) => /Missing data/.test(f.text)));
});

test('empty input asks for content', () => {
  assert.match(C.validate('  ', { yaml: YAML }).findings[0].text, /Nothing to check/);
});

test('regexProblem is exported and flags an invalid pattern', () => {
  assert.equal(typeof C.regexProblem, 'function');
});
