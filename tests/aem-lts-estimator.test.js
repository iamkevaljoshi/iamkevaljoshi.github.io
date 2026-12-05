const test = require('node:test');
const assert = require('node:assert/strict');
const tool = require('../assets/js/tools/aem-lts-estimator.js');
const input = { assessment: '10', code: '20', platform: '10', testing: '10', cutover: '0', contingency: '20', team: '2', focus: '50' };

test('calculates effort and capacity with explicit contingency and focus', () => {
  assert.deepEqual(tool.calculate(input), { base: 50, total: 60, workingDays: 60 });
});

test('rejects empty or invalid capacity and negative effort', () => {
  assert.throws(() => tool.calculate({ ...input, team: '' }), /team/);
  assert.throws(() => tool.calculate({ ...input, focus: '0' }), /focus/);
  assert.throws(() => tool.calculate({ ...input, code: '-1' }), /code/);
});
