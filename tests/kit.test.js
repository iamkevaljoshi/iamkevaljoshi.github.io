const test = require('node:test');
const assert = require('node:assert/strict');
const rb = require('../assets/js/tools/robots-txt.js');
globalThis.KJRobotsCheck = rb;
const K = require('../assets/js/tools/kit.js');

test('csvCell quotes commas, quotes and line breaks', () => {
  assert.equal(K.csvCell('a,b'), '"a,b"');
  assert.equal(K.csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(K.csvCell('a\nb'), '"a\nb"');
  assert.equal(K.csvCell('a;b', ';'), '"a;b"');
  assert.equal(K.csvCell(null), '');
});

test('csvCell neutralises spreadsheet formulas but leaves numbers alone', () => {
  for (const v of ['=1+1', '+cmd|x', '-2+3', '@SUM(A1)', '\tx', '\rx']) assert.ok(K.csvCell(v).replace(/^"/, '').startsWith("'"), JSON.stringify(v));
  assert.equal(K.csvCell(-3), '-3');
  assert.equal(K.csvCell('-5'), '-5');
  assert.equal(K.csvCell('+12.5'), '+12.5');
  assert.equal(K.csvCell('=HYPERLINK("http://x","y")'), '"\'=HYPERLINK(""http://x"",""y"")"');
});

test('csv() joins rows with CRLF by default and guards every cell', () => {
  assert.equal(K.csv([['x', '=y'], [1, '@z']]), "x,'=y\r\n1,'@z");
});

test('no tool keeps its own CSV quoting (only the sample generator in aem-estimator.js is allowed)', () => {
  const fs = require('node:fs'), path = require('node:path');
  const dir = path.join(__dirname, '..', 'assets', 'js', 'tools');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js') && x !== 'kit.js' && x !== 'aem-estimator.js')) {
    assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /replace\(\/"\/g, '""'\)/, f + ' has its own CSV quoting');
  }
});

test('scrollBehavior respects prefers-reduced-motion', () => {
  assert.equal(K.scrollBehavior(), 'smooth');
  globalThis.matchMedia = (q) => ({ matches: /reduce/.test(q) });
  try { assert.equal(K.scrollBehavior(), 'auto'); } finally { delete globalThis.matchMedia; }
});

test('kit robots helpers delegate to the validator engine (audit repro case)', () => {
  const txt = 'User-agent: *\nDisallow: /\n\nUser-agent: Googlebot\nAllow: /\n\nUser-agent: Googlebot-Image\nDisallow: /private/\n';
  const parsed = K.parseRobots(txt);
  for (const [agent, path] of [['Googlebot', '/x'], ['Googlebot-Image', '/private/a'], ['Googlebot-Image', '/pub'], ['GPTBot', '/x'], ['googlebot-news', '/x']]) {
    const viaKit = K.isAllowed(parsed, agent, path).allowed;
    const viaEngine = rb.test(rb.parse(txt), agent, path).allowed;
    assert.equal(viaKit, viaEngine, agent + ' ' + path);
  }
  assert.equal(K.isAllowed(parsed, 'Googlebot-Image', '/private/a').allowed, false, 'longest product token wins');
  assert.equal(K.isAllowed(parsed, 'Googlebot', '/anything').allowed, true);
  assert.equal(K.isAllowed(parsed, 'GPTBot', '/x').allowed, false, 'falls back to *');
});

test('longest rule wins and allow beats disallow on a tie', () => {
  const p = K.parseRobots('User-agent: *\nDisallow: /a/\nAllow: /a/b/\nDisallow: /t\nAllow: /t\n');
  assert.equal(K.isAllowed(p, 'x', '/a/b/c').allowed, true);
  assert.equal(K.isAllowed(p, 'x', '/a/c').allowed, false);
  assert.equal(K.isAllowed(p, 'x', '/t').allowed, true);
});

test('robots.txt itself is always allowed; wildcard and $ anchors work', () => {
  const p = K.parseRobots('User-agent: *\nDisallow: /\n');
  assert.equal(K.isAllowed(p, 'x', '/robots.txt').allowed, true);
  const q = K.parseRobots('User-agent: *\nDisallow: /*.pdf$\n');
  assert.equal(K.isAllowed(q, 'x', '/a/b.pdf').allowed, false);
  assert.equal(K.isAllowed(q, 'x', '/a/b.pdf?x=1').allowed, true);
});

test('parseRobots reports invalid and unknown lines and sitemaps', () => {
  const r = K.parseRobots('garbage line\nUser-agent: *\nFoo: bar\nSitemap: https://e.com/s.xml\nAllow: /\n');
  assert.equal(r.invalid.length, 1);
  assert.equal(r.unknown.length, 1);
  assert.deepEqual(r.sitemaps, ['https://e.com/s.xml']);
});

test('without robots-txt.js loaded the helper fails with a clear message', () => {
  const saved = globalThis.KJRobotsCheck;
  delete globalThis.KJRobotsCheck;
  try { assert.throws(() => K.parseRobots('User-agent: *'), /robots-txt\.js must be loaded/); } finally { globalThis.KJRobotsCheck = saved; }
});
