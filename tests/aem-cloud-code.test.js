const test = require('node:test');
const assert = require('node:assert/strict');
const tool = require('../assets/js/tools/aem-cloud-code.js');

test('identifies administrative resolver and local file lines', () => {
  const findings = tool.check('factory.getAdministrativeResourceResolver(null);\nnew File("/tmp/output");');
  assert.ok(findings.some((f) => f.text.includes('Line 1') && f.text.includes('Administrative')));
  assert.ok(findings.some((f) => f.text.includes('Line 2') && f.text.includes('filesystem')));
});

test('does not claim a missing mapping when seeing a service resolver', () => {
  const findings = tool.check('factory.getServiceResourceResolver(authInfo);');
  assert.ok(findings.some((f) => f.text.includes('cannot prove')));
  assert.throws(() => tool.check(''), /Paste/);
});
