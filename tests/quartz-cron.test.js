const test = require('node:test');
const assert = require('node:assert/strict');
const cron = require('../assets/js/tools/quartz-cron.js');

test('builds ten daily matches in a half-hour timezone', () => {
  const result = cron.schedule({ frequency: 'daily', hour: '9', minute: '0', zone: 'Asia/Kolkata' }, Date.parse('2027-01-01T00:00:00Z'));
  assert.equal(result.expression, '0 0 9 * * ?');
  assert.equal(result.times.length, 10);
  assert.equal(result.times[0].iso, '2027-01-01T03:30:00.000Z');
});

test('handles DST gaps and overlaps as wall-clock candidates', () => {
  const gap = cron.schedule({ frequency: 'daily', hour: '2', minute: '30', zone: 'America/New_York' }, Date.parse('2027-03-14T00:00:00Z'));
  assert.equal(gap.times[0].iso, '2027-03-15T06:30:00.000Z');
  const overlap = cron.schedule({ frequency: 'daily', hour: '1', minute: '30', zone: 'America/New_York' }, Date.parse('2027-11-07T00:00:00Z'));
  assert.deepEqual(overlap.times.slice(0, 2).map((t) => t.iso), ['2027-11-07T05:30:00.000Z', '2027-11-07T06:30:00.000Z']);
});

test('builds weekly and monthly expressions and rejects invalid input', () => {
  assert.equal(cron.schedule({ frequency: 'weekly', hour: 12, minute: 5, weekday: 'MON', zone: 'UTC' }, Date.parse('2027-01-01Z')).expression, '0 5 12 ? * MON');
  assert.equal(cron.schedule({ frequency: 'monthly', hour: 0, minute: 0, day: 28, zone: 'UTC' }, Date.parse('2027-01-01Z')).expression, '0 0 0 28 * ?');
  assert.throws(() => cron.schedule({ frequency: 'daily', hour: 24, minute: 0, zone: 'UTC' }), /Hour/);
  assert.throws(() => cron.schedule({ frequency: 'daily', hour: 1, minute: 0, zone: 'invalid' }), /timezone/);
});
