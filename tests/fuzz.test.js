/* Generic fuzz smoke test: every tool module that exports functions is loaded in its own process and called with
   empty, unicode, 1 MB and 1 MB-of-lines input. A call may throw, but it must not hang, overflow the stack or
   take longer than 4 s of CPU time (scaled for slow machines, see helpers/fuzz-one.js). The child process is killed
   after a hard timeout of 30 s (the timeout guard), and the modules run four at a time. */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');

const dir = path.join(__dirname, '..', 'assets', 'js', 'tools');
const child = path.join(__dirname, 'helpers', 'fuzz-one.js');
const modules = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && /module\.exports/.test(fs.readFileSync(path.join(dir, f), 'utf8'))).sort();

/* Limits are 30 s for the child and 40 s for the test on a normal machine. On a busy or throttled machine (the same
   speed factor that fuzz-one.js uses) they are stretched, so load alone cannot fail the test. */
const c0 = process.cpuUsage(); let sink = 0; for (let i = 0; i < 1e7; i++) sink += i % 7;
const calib = process.cpuUsage(c0).user / 1000;   // about 10 to 15 ms on an idle machine; sink keeps the loop from being removed
const SPEED = sink < 0 ? 1 : Math.max(1, calib / 20);
const CHILD_MS = Math.round(30000 * SPEED), TEST_MS = Math.round(40000 * SPEED);

/* Known slow inputs that are tracked elsewhere. Keep this empty: every entry needs a reason and an owner. */
const KNOWN_SLOW = {};

describe('fuzz smoke', { concurrency: 4 }, () => {
for (const m of modules) {
  test(m, { timeout: TEST_MS }, async () => {
    const r = await new Promise((resolve) => execFile(process.execPath, [child, m], { encoding: 'utf8', timeout: CHILD_MS, maxBuffer: 1 << 24 }, (error, stdout, stderr) => resolve({ error, stdout, stderr })));
    if (r.error) assert.fail('child failed or timed out after ' + Math.round(CHILD_MS / 1000) + ' s: ' + String(r.error.message).slice(0, 300) + ' ' + String(r.stderr).slice(0, 300));
    const res = JSON.parse(r.stdout.trim().split('\n').pop());
    if (res.loadError) { console.log('# ' + m + ' not loadable in node (' + res.loadError + '), skipped'); return; }
    const slow = res.slow.filter((s) => !(KNOWN_SLOW[m] || []).includes(s.fn));
    assert.deepEqual(res.crashed, [], 'stack overflow or crash');
    assert.deepEqual(slow, [], 'calls slower than 4 s');
  });
}
});
