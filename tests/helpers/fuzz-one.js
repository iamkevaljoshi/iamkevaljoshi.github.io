/* Child process for tests/fuzz.test.js: loads one tool module and calls every exported function with hostile
   inputs (empty, unicode, 1 MB of text, 1 MB of short lines). Prints one JSON line:
   { module, loadError?, calls, slow: [{fn, input, ms}], crashed: [{fn, input, error}] }.
   Thrown errors are fine (a tool may reject bad input); hangs and very slow calls are not. */
const path = require('node:path');
const SLOW_MS = 4000;
process.on('unhandledRejection', () => {});   // async tools reject on bad input; that is allowed, only hangs matter
const name = process.argv[2];
const out = { module: name, calls: 0, slow: [], crashed: [] };
try {
  globalThis.window = globalThis;
  globalThis.KJRobotsCheck = require('../../assets/js/tools/robots-txt.js');
  var mod = require(path.join('../../assets/js/tools', name));
} catch (e) { out.loadError = String(e && e.message || e).slice(0, 200); console.log(JSON.stringify(out)); process.exit(0); }

/* Timing uses CPU time (not wall clock) divided by a machine-speed factor measured with a fixed loop, so a busy or
   throttled computer does not cause false alarms. On an idle machine the loop takes about 10 to 15 ms and SPEED is 1. */
const c0 = process.cpuUsage(); let sink = 0; for (let i = 0; i < 1e7; i++) sink += i % 7;
const calib = Math.round(process.cpuUsage(c0).user / 1000);
const SPEED = Math.max(1, calib / 20);
if (process.env.FUZZ_TRACE) process.stderr.write('calibration: ' + calib + ' ms for the 1e7 loop, speed factor ' + SPEED.toFixed(1) + ' (sink ' + sink + ')\n');
const MB = 1024 * 1024;
const inputs = {
  empty: '',
  unicode: 'ünïcödé 日本語 🚀 \u0000 \uFFFF \u202E a\u0301 ' + '\uD83D',
  'one-mb': 'a'.repeat(MB),
  'one-mb-lines': 'a b,c\n'.repeat(Math.floor(MB / 6)),
};
/* A function that has already used 6 s on big inputs is not called with more of them: it has been shown to be
   slow-but-bounded, and repeating the call only makes the whole run longer. */
const spent = {};
function visit(obj, label, depth) {
  Object.keys(obj).forEach((k) => {
    let v; try { v = obj[k]; } catch (e) { return; }
    if (typeof v === 'function' && !/^[A-Z]/.test(k)) {
      Object.keys(inputs).forEach((iname) => {
        const s = inputs[iname];
        /* small inputs get every argument shape; the 1 MB inputs get three, to keep the whole run short */
        const shapes = s.length > 1000 ? [[s], [s, s], [{}, s]] : [[s], [s, {}], [s, s], [[s]], [{}, s]];
        shapes.forEach((args) => {
          if (s.length > 1000 && (spent[label + k] || 0) > 6000) return;
          if (process.env.FUZZ_TRACE) process.stderr.write(label + k + ' ' + iname + ' ' + args.length + '\n');
          const t = process.cpuUsage();
          try { const rv = v.apply(obj, args); if (rv && typeof rv.then === 'function') rv.then(null, () => {}); } catch (e) { if (e instanceof RangeError && /call stack/.test(e.message)) out.crashed.push({ fn: label + k, input: iname, error: 'stack overflow' }); }
          const cu = process.cpuUsage(t), ms = Math.round((cu.user + cu.system) / 1000 / SPEED); out.calls++;
          if (s.length > 1000) spent[label + k] = (spent[label + k] || 0) + ms;
          if (process.env.FUZZ_TRACE && ms > 500) process.stderr.write('  ^ ' + ms + ' ms\n');
          if (ms > SLOW_MS) out.slow.push({ fn: label + k, input: iname, ms });
        });
      });
    } else if (v && typeof v === 'object' && !Array.isArray(v) && depth < 1 && /^[a-z]/.test(k)) visit(v, label + k + '.', depth + 1);
  });
}
const api = typeof mod === 'function' ? { default: mod } : mod;
visit(api, '', 0);
console.log(JSON.stringify(out));
