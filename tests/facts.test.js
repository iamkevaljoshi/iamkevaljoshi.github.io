'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const load = () => import('../scripts/check-facts.mjs');
const files = { 'a.md': 'The deadline is 31 January 2027 for everyone.', 'b.md': 'Nothing relevant here.' };
const readFile = p => (p in files ? files[p] : null);
const base = { id: 'x', claim: 'c', value: '31 January 2027', source: 'https://example.com', as_of: '2026-12-24', review_by: '2027-06-01', kind: 'deadline', used_in: ['a.md'] };

test('a fresh fact whose value is still in the file gives no warning', async () => {
  const { checkFacts } = await load();
  const r = checkFacts([base], { today: '2026-12-24', readFile });
  assert.equal(r.errors.length, 0);
  assert.equal(r.warnings.length, 0);
});

test('a passed review_by date warns and names the source and files', async () => {
  const { checkFacts } = await load();
  const r = checkFacts([{ ...base, review_by: '2026-12-01' }], { today: '2026-12-24', readFile });
  assert.equal(r.errors.length, 0);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0].msg, /passed 23 day/);
  assert.match(r.warnings[0].msg, /example\.com/);
  assert.match(r.warnings[0].msg, /a\.md/);
});

test('review_by on the day itself is not passed, but is reported as due soon', async () => {
  const { checkFacts } = await load();
  const r = checkFacts([{ ...base, review_by: '2026-12-24' }], { today: '2026-12-24', readFile });
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0].msg, /due in 0 day/);
});

test('a cited file that no longer contains the value warns', async () => {
  const { checkFacts } = await load();
  const r = checkFacts([{ ...base, used_in: ['a.md', 'b.md'] }], { today: '2026-12-24', readFile });
  assert.equal(r.warnings.length, 1);
  assert.equal(r.warnings[0].file, 'b.md');
  assert.match(r.warnings[0].msg, /no longer contains/);
});

test('a missing cited file warns instead of crashing', async () => {
  const { checkFacts } = await load();
  const r = checkFacts([{ ...base, used_in: ['gone.md'] }], { today: '2026-12-24', readFile });
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0].msg, /does not exist/);
});

test('a broken register is an error: missing value, bad date, duplicate id', async () => {
  const { checkFacts } = await load();
  const r = checkFacts([base, { ...base }, { ...base, id: 'y', value: '' }, { ...base, id: 'z', review_by: 'soon' }], { today: '2026-12-24', readFile });
  assert.ok(r.errors.some(e => /duplicate/.test(e.msg)));
  assert.ok(r.errors.some(e => /value is missing/.test(e.msg)));
  assert.ok(r.errors.some(e => /review_by is not/.test(e.msg)));
});

test('parseFacts reads a top-level list with flow lists, quotes and trailing comments', async () => {
  const { parseFacts } = await load();
  const f = parseFacts('# c\n- id: a\n  value: "x: y"\n  source: ""   # none\n  review_by: 2027-01-01\n  used_in: ["p.md", "q.md"]\n\n- id: b\n  value: "z"\n');
  assert.equal(f.length, 2);
  assert.equal(f[0].value, 'x: y');
  assert.equal(f[0].source, '');
  assert.deepEqual(f[0].used_in, ['p.md', 'q.md']);
  assert.equal(f[1].id, 'b');
});

test('the command exits 0 on warnings and 1 on a broken register', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'facts-'));
  fs.mkdirSync(path.join(dir, '_data'));
  fs.writeFileSync(path.join(dir, 'a.md'), 'other text');
  fs.writeFileSync(path.join(dir, '_data', 'facts.yml'),
    '- id: old\n  value: "gone"\n  as_of: 2020-01-01\n  review_by: 2020-02-01\n  used_in: ["a.md"]\n');
  const script = path.join(__dirname, '..', 'scripts', 'check-facts.mjs');
  const ok = spawnSync(process.execPath, [script, '--root', dir, '--today', '2026-12-24'], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /2 warning/);
  fs.writeFileSync(path.join(dir, '_data', 'facts.yml'), '- id: bad\n  used_in: []\n');
  const bad = spawnSync(process.execPath, [script, '--root', dir, '--today', '2026-12-24'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
});

test('the real register is well formed and every cited value is present today', async () => {
  const { run } = await load();
  const rep = run(path.join(__dirname, '..'), { today: '2026-12-24' });
  assert.equal(rep.errors.length, 0, JSON.stringify(rep.errors));
  const stale = rep.warnings.filter(w => /no longer contains|does not exist/.test(w.msg));
  assert.equal(stale.length, 0, JSON.stringify(stale));
  const facts = require('node:fs').readFileSync(path.join(__dirname, '..', '_data', 'facts.yml'), 'utf8').match(/^- id:/gm) || [];
  assert.ok(facts.length >= 30, 'at least 30 facts, found ' + facts.length);
});
