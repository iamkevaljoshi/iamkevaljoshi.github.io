'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const load = n => import('../scripts/' + n + '.mjs');

test('parseFrontMatter reads scalars, flow lists and flow maps', async () => {
  const { parseFrontMatter } = await load('lib');
  const p = parseFrontMatter('---\ntitle: "A: b"\norder: 5\ntags: [AEM, "Edge Delivery"]\nok: true\nadded: 2026-11-23 22:30:00 +0530\nterms:\n  - { t: "X", d: "y, z" }\n---\nbody\n');
  assert.equal(p.data.title, 'A: b');
  assert.equal(p.data.order, 5);
  assert.deepEqual(p.data.tags, ['AEM', 'Edge Delivery']);
  assert.equal(p.data.ok, true);
  assert.equal(p.data.added, '2026-11-23 22:30:00 +0530');
  assert.deepEqual(p.data.terms, [{ t: 'X', d: 'y, z' }]);
  assert.equal(p.body, 'body\n');
  assert.equal(parseFrontMatter('no front matter'), null);
});

test('parseYaml reads block lists of maps with nested lists (quiz and faq shapes)', async () => {
  const { parseYaml } = await load('lib');
  const d = parseYaml([
    'quiz:',
    '  - q: "Why?"',
    '    options:',
    '      - "one"',
    "      - 'two'",
    '      - three',
    '      - four',
    '    answer: 2',
    '    why: "Because."',
    '  - q: "Second"',
    '    options: [a, b, c, d]',
    '    answer: 0',
    'faq:',
    "  - q: 'It''s fine'",
    '    a: "Path C:\\\\x"',
    'note: |',
    '  line one',
    '  line two',
    'after: 1 # comment',
  ].join('\n'));
  assert.equal(d.quiz.length, 2);
  assert.deepEqual(d.quiz[0].options, ['one', 'two', 'three', 'four']);
  assert.equal(d.quiz[0].answer, 2);
  assert.deepEqual(d.quiz[1].options, ['a', 'b', 'c', 'd']);
  assert.equal(d.faq[0].q, "It's fine");
  assert.equal(d.faq[0].a, 'Path C:\\x');
  assert.equal(d.note, 'line one\nline two');
  assert.equal(d.after, 1);
});

test('markLines flags fenced code and prose() strips code, tags and URLs', async () => {
  const { markLines, prose } = await load('lib');
  const lines = markLines('text\n```js\nconst a = 1;\n```\nmore\n~~~\nx\n~~~\n');
  assert.deepEqual(lines.slice(0, 8).map(l => l.inCode), [false, true, true, true, false, true, true, true]);
  assert.equal(prose('see `color` at https://x.com/color and <b>colour</b>').includes('color'), false);
});

test('front matter: lesson description length and quiz shape', async () => {
  const { checkLesson, parseJekyllDate } = await load('check-front-matter');
  const msgs = [];
  const add = (l, m) => msgs.push(m);
  checkLesson({ description: 'x'.repeat(160), quiz: [{ q: 'q', options: ['a', 'b', 'c', 'd'], answer: 3 }] }, add);
  assert.deepEqual(msgs, []);
  checkLesson({ description: 'x'.repeat(161), quiz: [{ q: 'q', options: ['a', 'b', 'c'], answer: 3 }] }, add);
  assert.equal(msgs.length, 3);
  assert.ok(msgs.some(m => /161/.test(m)));
  assert.ok(msgs.some(m => /3 options/.test(m)));
  assert.ok(msgs.some(m => /out of range/.test(m)));
  assert.equal(parseJekyllDate('2026-11-23 22:30:00 +0530').toISOString(), '2026-11-23T17:00:00.000Z');
  assert.equal(parseJekyllDate('2026-11-23').toISOString(), '2026-11-23T00:00:00.000Z');
  assert.equal(parseJekyllDate('soon'), null);
});

test('front matter run: category, future added, duplicate order, last_reviewed', async () => {
  const { run } = await load('check-front-matter');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-'));
  const w = (f, s) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), s); };
  w('_topics/ai.md', '---\ntitle: AI\n---\n');
  w('_posts/2026-01-01-a.md', '---\ntitle: a\ndate: 2026-01-01\ncategory: nope\nlast_reviewed: 2026-13-40\n---\n');
  w('_posts/2026-01-02-b.md', '---\ntitle: b\ndate: 2026-01-02\ncategory: ai\nlast_reviewed: 2026-12-01\n---\n');
  w('_tools/x.html', '---\ncategory: AI\norder: 1\nadded: 2030-01-01 00:00:00 +0000\n---\n');
  w('_tools/y.html', '---\ncategory: AI\norder: 1\nadded: 2026-01-01 00:00:00 +0000\n---\n');
  const rep = run(root, new Date('2026-12-24T00:00:00Z'));
  const msgs = rep.errors.map(e => e.msg).join('\n');
  assert.match(msgs, /category "nope"/);
  assert.match(msgs, /last_reviewed/);
  assert.match(msgs, /in the future/);
  assert.match(msgs, /order 1 is also used/);
  assert.equal(rep.errors.length, 4);
});

test('tool FAQ: raw tags are flagged, entities and comparisons are not', async () => {
  const { faqProblems } = await load('check-tool-faq');
  assert.deepEqual(faqProblems([{ q: 'ok', a: 'use &lt;your-id&gt; and 3 < 5 or a <5' }]), []);
  assert.equal(faqProblems([{ q: 'q', a: 'put <your-id> here' }]).length, 1);
  assert.equal(faqProblems([{ q: 'q' }]).length, 1);
});

test('Liquid in code: unwrapped braces are found, raw-wrapped and prose are not', async () => {
  const { findUnwrapped, findUnwrappedHtml } = await load('check-liquid-in-code');
  const md = 'prose {{ ok }}\n```yaml\na: ${{ secrets.X }}\n```\n\n```yaml\n{% raw %}\nb: ${{ secrets.Y }}\n{% endraw %}\n```\n';
  const hits = findUnwrapped(md);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].line, 3);
  assert.equal(findUnwrappedHtml('<p>{{ x }}</p><pre>a {{ b }}</pre><code>{% raw %}{{ c }}{% endraw %}</code>').length, 1);
});

test('spelling: finds American spellings, skips code, URLs and Title Case names', async () => {
  const { findHits } = await load('check-spelling');
  const { prose } = await load('lib');
  assert.deepEqual(findHits(prose('We optimize the behavior.')).map(h => h.suggest), ['optimise', 'behaviour']);
  assert.deepEqual(findHits(prose('Use `optimize()` at https://x.com/behavior now.')), []);
  assert.deepEqual(findHits(prose('The Best Practices Analyzer runs.')), []);
  assert.deepEqual(findHits('my_optimize_flag and optimize.js'), []);
  assert.equal(findHits('Colour and optimise are fine').length, 0);
});

test('links: extractRefs ignores code, resolves internal targets, skips external', async () => {
  const L = await load('check-links');
  const html = '<a href="/a/">x</a><pre><a href="/nope/">y</a></pre><code>&lt;a href="/n2"&gt;</code><img src="/i.png" srcset="/i1.png 1x, /i2.png 2x"><a href="https://example.com/z">e</a><!-- <a href="/c"> -->';
  assert.deepEqual(L.extractRefs(html).map(r => r.url), ['/a/', '/i.png', '/i1.png', '/i2.png', 'https://example.com/z']);
  assert.equal(L.internalTarget('https://example.com/z', 'x.html'), null);
  assert.equal(L.internalTarget('mailto:a@b.c', 'x.html'), null);
  assert.deepEqual(L.internalTarget('https://iamkevaljoshi.github.io/a/?q=1#h', 'x.html'), { pathname: '/a/', hash: 'h' });
  assert.deepEqual(L.internalTarget('../b.html', 'a/c/index.html'), { pathname: '/a/b.html', hash: '' });
  assert.deepEqual(L.internalTarget('#top', 'a/index.html'), { pathname: '/a/index.html', hash: 'top' });
});

test('links run: reports broken links and images, accepts directory and extensionless pages', async () => {
  const L = await load('check-links');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lk-'));
  const w = (f, s) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); };
  w('index.html', '<a href="/about/">a</a><a href="/privacy">p</a><a href="/gone/">g</a><img src="/missing.png"><a href="/about/#nope">h</a>');
  w('about/index.html', '<h1 id="top">x</h1>');
  w('privacy.html', 'x');
  const rep = L.run(d, { anchors: true });
  assert.deepEqual(rep.errors.map(e => e.msg).sort(), ['broken: a[href] /gone/', 'broken: img[src] /missing.png']);
  assert.equal(rep.warnings.length, 1);
});
