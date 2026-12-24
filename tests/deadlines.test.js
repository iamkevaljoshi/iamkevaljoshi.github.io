const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../assets/js/tools/deadlines.js');

const t = (s) => D.parseDate(s);
const ev = (id, date, category, extra) => Object.assign({ id, date, title: 'Title ' + id, category, source: 'https://example.com/' + id, verified: '2026-12-24' }, extra || {});
const events = D.normalise([
  ev('c', '2027-03-30', 'AEMaaCS'), ev('a', '2027-01-11', 'AEMaaCS'), ev('b', '2027-01-31', 'Compliance'),
  ev('m', '2027-05-01', 'AEMaaCS', { label: 'May 2027' }), ev('p', '2026-04-14', 'AEMaaCS'), ev('x', 'not-a-date', 'AI')
]);

test('parseDate accepts real dates only', () => {
  for (const [s, ok] of [['2027-01-31', 1], ['2028-02-29', 1], ['2027-02-29', 0], ['2027-13-01', 0], ['2027-1-1', 0], ['', 0], [null, 0], ['2027-04-31', 0]])
    assert.equal(!isNaN(t(s)), !!ok, String(s));
});

test('daysBetween across month ends, leap day and the year boundary', () => {
  const cases = [['2026-12-24', '2027-01-11', 18], ['2026-12-31', '2027-01-01', 1], ['2027-01-31', '2027-02-01', 1],
    ['2027-02-28', '2027-03-01', 1], ['2028-02-28', '2028-03-01', 2], ['2026-12-24', '2027-12-24', 365], ['2027-01-11', '2027-01-11', 0], ['2027-01-11', '2027-01-10', -1]];
  for (const [a, b, n] of cases) assert.equal(D.daysBetween(t(a), t(b)), n, a + ' to ' + b);
});

test('localDay uses the local calendar day, not the instant', () => {
  assert.equal(D.isoDate(D.localDay(new Date(2027, 0, 1, 23, 59, 59))), '2027-01-01');
  assert.equal(D.isoDate(D.localDay(new Date(2026, 11, 31, 0, 0, 1))), '2026-12-31');
});

test('formatDate and describeDays', () => {
  assert.equal(D.formatDate(t('2027-03-05')), '5 March 2027');
  assert.deepEqual([18, 1, 0, -1, -5, null].map(D.describeDays), ['in 18 days', 'tomorrow', 'today', '1 day ago', '5 days ago', 'month only']);
});

test('normalise sorts by date, drops bad dates and flags month-only events', () => {
  assert.deepEqual(events.map((e) => e.id), ['p', 'a', 'b', 'c', 'm']);
  assert.equal(events.find((e) => e.id === 'm').monthOnly, true);
  assert.equal(events.find((e) => e.id === 'a').monthOnly, false);
  assert.deepEqual(D.normalise(null), []);
  assert.deepEqual(D.normalise([null, 5, {}]), []);
});

test('filterEvents by category, upcoming only and both', () => {
  const today = t('2027-01-11');
  assert.equal(D.filterEvents(events, {}).length, 5);
  assert.deepEqual(D.filterEvents(events, { categories: ['Compliance'] }).map((e) => e.id), ['b']);
  assert.deepEqual(D.filterEvents(events, { categories: ['AEMaaCS', 'Compliance'], upcomingOnly: true, today }).map((e) => e.id), ['a', 'b', 'c', 'm']);
  assert.ok(!D.filterEvents(events, { upcomingOnly: true, today }).some((e) => e.id === 'p'), 'past event removed');
  assert.ok(D.filterEvents(events, { upcomingOnly: true, today }).some((e) => e.id === 'a'), 'today counts as upcoming');
});

test('filterEvents with no matches or bad input returns an empty list', () => {
  assert.deepEqual(D.filterEvents(events, { categories: ['EDS'] }), []);
  assert.deepEqual(D.filterEvents(events, { upcomingOnly: true, today: t('2031-01-01') }), []);
  assert.deepEqual(D.filterEvents(null, {}), []);
  assert.deepEqual(D.filterEvents([], { categories: ['AI'] }), []);
});

test('categoriesIn keeps the fixed order and only categories that exist', () => {
  assert.deepEqual(D.categoriesIn(events), ['AEMaaCS', 'Compliance']);
  assert.deepEqual(D.categoriesIn([]), []);
});

test('daysRemaining is null for month-only events', () => {
  assert.equal(D.daysRemaining(events.find((e) => e.id === 'm'), t('2027-01-01')), null);
  assert.equal(D.daysRemaining(events.find((e) => e.id === 'c'), t('2027-03-01')), 29);
});

test('escapeText escapes backslash, semicolon, comma and newlines', () => {
  const rows = [['a,b', 'a\\,b'], ['a;b', 'a\\;b'], ['a\\b', 'a\\\\b'], ['a\nb', 'a\\nb'], ['a\r\nb', 'a\\nb'], ['a\rb', 'a\\nb'], ['\\;,', '\\\\\\;\\,'], ['', ''], [null, '']];
  for (const [i, o] of rows) assert.equal(D.escapeText(i), o);
});

test('foldLine folds at 75 octets with CRLF and a space', () => {
  assert.equal(D.foldLine('x'.repeat(75)), 'x'.repeat(75));
  const folded = D.foldLine('x'.repeat(76));
  assert.equal(folded, 'x'.repeat(75) + '\r\n x');
  const long = D.foldLine('y'.repeat(200)).split('\r\n');
  assert.deepEqual(long.map((l) => Buffer.byteLength(l)), [75, 75, 52]);
  assert.ok(long.slice(1).every((l) => l[0] === ' '));
  assert.equal(long.map((l, i) => (i ? l.slice(1) : l)).join(''), 'y'.repeat(200));
});

test('foldLine counts octets and never splits a multibyte character', () => {
  const s = 'é'.repeat(60) + '😀'.repeat(10); // 2 octets each, then 4 octets each
  const lines = D.foldLine(s).split('\r\n');
  for (const l of lines) assert.ok(Buffer.byteLength(l) <= 75, l.length + ' chars');
  assert.equal(lines.map((l, i) => (i ? l.slice(1) : l)).join(''), s);
  assert.ok(!/\uFFFD/.test(Buffer.from(lines.join(''), 'utf8').toString('utf8')));
});

const NOW = Date.UTC(2026, 11, 24, 9, 5, 7);
test('buildIcs makes an all-day, CRLF-terminated calendar with the required properties', () => {
  const ics = D.buildIcs(D.filterEvents(events, { categories: ['Compliance'] }), { now: NOW });
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(ics), 'every line break is CRLF');
  for (const needle of ['BEGIN:VEVENT', 'UID:b-2027-01-31@iamkevaljoshi.github.io', 'DTSTAMP:20261224T090507Z', 'DTSTART;VALUE=DATE:20270131', 'DTEND;VALUE=DATE:20270201', 'SUMMARY:Title b', 'URL:https://example.com/b', 'END:VEVENT'])
    assert.ok(ics.includes(needle), needle);
  assert.ok(ics.replace(/\r\n /g, '').includes('DESCRIPTION:Title b\\nCategory: Compliance\\nSource: https://example.com/b\\nVerified: 2026-12-24'));
  assert.ok(!ics.includes('VALARM'));
});

test('buildIcs DTEND rolls over month and year ends', () => {
  const e = D.normalise([ev('y', '2026-12-31', 'AI'), ev('f', '2028-02-29', 'AI')]);
  const ics = D.buildIcs(e, { now: NOW });
  assert.ok(ics.includes('DTEND;VALUE=DATE:20270101'));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20280301'));
});

test('buildIcs escapes text, folds long lines and leaves month-only events out', () => {
  const e = D.normalise([ev('z', '2027-02-01', 'AI', { title: 'Bing, then; Google\\Other\nline two ' + 'word '.repeat(30) }), ev('m', '2027-05-01', 'AEMaaCS', { label: 'May 2027' })]);
  const ics = D.buildIcs(e, { now: NOW });
  assert.ok(!ics.includes('UID:m-'));
  assert.ok(ics.includes('SUMMARY:Bing\\, then\\; Google\\\\Other\\nline two'));
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
  const unfolded = ics.replace(/\r\n /g, '');
  assert.ok(unfolded.includes('Source: https://example.com/z'));
});

test('buildIcs adds a VALARM only when a reminder is set', () => {
  const one = D.normalise([ev('r', '2027-04-27', 'AEMaaCS')]);
  const ics = D.buildIcs(one, { now: NOW, reminderDays: 7 });
  assert.ok(ics.includes('BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Title r\r\nTRIGGER:-P7D\r\nEND:VALARM'));
  assert.ok(!D.buildIcs(one, { now: NOW, reminderDays: 0 }).includes('VALARM'));
  assert.ok(!D.buildIcs(one, { now: NOW, reminderDays: 'abc' }).includes('VALARM'));
});

test('buildIcs with no events is a valid empty calendar', () => {
  for (const input of [[], null, undefined]) {
    const ics = D.buildIcs(input, { now: NOW });
    assert.ok(ics.includes('BEGIN:VCALENDAR') && ics.includes('END:VCALENDAR') && !ics.includes('VEVENT'));
  }
});

test('UIDs in the real register are unique', () => {
  const text = fs.readFileSync(path.join(__dirname, '..', '_data', 'facts.yml'), 'utf8');
  const ids = [...text.matchAll(/^- id: (\S+)/gm)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok((text.match(/^ {2}event_date: \d{4}-\d{2}-\d{2}$/gm) || []).length >= 15);
});
