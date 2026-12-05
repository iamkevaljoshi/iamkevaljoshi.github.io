const test = require('node:test');
const assert = require('node:assert/strict');
const adr = require('../assets/js/tools/adr-nfr.js');

test('exports entered decision and only selected NFRs', () => {
  const result = adr.build({ title: 'Search choice', status: 'Proposed', context: 'A problem', decision: 'Use option A' }, ['performance', 'security']);
  assert.match(result, /# Search choice/);
  assert.match(result, /A problem/);
  assert.match(result, /Use option A/);
  assert.match(result, /### Performance/);
  assert.match(result, /### Security/);
  assert.doesNotMatch(result, /### Availability/);
});

test('rejects missing title and unknown selection', () => {
  assert.throws(() => adr.build({ title: '' }, []), /title/);
  assert.throws(() => adr.build({ title: 'Test' }, ['unknown']), /Unknown/);
});
