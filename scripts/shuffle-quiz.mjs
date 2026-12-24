#!/usr/bin/env node
// Deterministic quiz answer-position rebalancer for the AI course (lessons FROM..TO in _data/courses.yml order).
// Usage: node scripts/shuffle-quiz.mjs [--write] [--from 13] [--to 49] [--seed 20261224]
// Only reorders the `options` lines and rewrites the `answer:` line; `why` and `q` are never touched.
// Questions whose q/options/why refer to a position or to another option are left fixed and reported.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : d; };
const WRITE = process.argv.includes('--write');
const FROM = +arg('from', 13), TO = +arg('to', 49), SEED = +arg('seed', 20261224);

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = rng(SEED);

const REF = [
  /\b(all|none|any|neither|both) of (the|these|those) (above|options|answers|choices)/i,
  /\b(all|none) of the above\b/i, /\bnone of (these|them)\b/i, /\bneither (of )?(these|them|of the)/i,
  /\bboth (of )?(the )?(options|answers|choices|statements)/i,
  /\bboth [A-D]\b/, /\b(options?|answers?|choices?|statements?) ?\(?[A-Da-d1-4]\)?\b/i, /\b[A-D] (and|or|&) [A-D]\b/, /^\(?[A-D][).:]\s/, /\([A-D]\)/,
  /\bthe (first|second|third|fourth|last|final|previous|preceding|following|other|remaining) (option|answer|choice|statement|one|two|three)\b/i,
  /\b(first|second|third|fourth|last) (option|answer|choice)\b/i, /\b(above|below) (option|answer|statement)s?\b/i,
  /\bthe (former|latter)\b/i, /\bthe other (options|answers|choices)\b/i, /\ball (four|three|two) (options|answers|choices)\b/i,
  /\b(options?|answers?|choices?) (above|below)\b/i, /\bthe (above|options|choices)\b/i,
];
const refs = s => REF.some(r => r.test(s));
const unq = l => l.replace(/^\s*-\s*/, '').trim();

const courses = fs.readFileSync(path.join(root, '_data/courses.yml'), 'utf8').split('\n');
let inAi = false; const slugs = [];
for (const l of courses) {
  if (/^\S/.test(l)) inAi = /^ai:/.test(l);
  const m = inAi && l.match(/order: (\d+),.*slug: ([\w-]+)/);
  if (m) slugs[+m[1]] = m[2];
}

// parse
const files = [];
for (let n = FROM; n <= TO; n++) {
  const f = path.join(root, '_learn/ai', slugs[n] + '.md');
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  const qs = lines.findIndex(l => l === 'quiz:');
  if (qs < 0) { files.push({ n, f, lines, qs: [] }); continue; }
  let end = qs + 1; while (end < lines.length && !/^\S/.test(lines[end])) end++;
  const items = []; let cur = null;
  for (let i = qs + 1; i < end; i++) {
    const l = lines[i];
    if (/^  - q:/.test(l)) { cur = { n, start: i, q: l, optIdx: [], ans: -1, why: '' }; items.push(cur); }
    else if (!cur) continue;
    else if (/^      - /.test(l) && cur.ans < 0 && cur.optIdx.length >= 0 && !cur.sawWhy) cur.optIdx.push(i);
    else if (/^    answer: \d+\s*$/.test(l)) { cur.ans = +l.match(/\d+/)[0]; cur.ansLine = i; }
    else if (/^    why:/.test(l)) { cur.why = l; cur.sawWhy = true; }
  }
  files.push({ n, f, lines, qs: items });
}
const all = files.flatMap(x => x.qs.map(q => ({ ...q, file: x })));
const fixed = [], movable = [], bad = [];
for (const q of all) {
  if (q.optIdx.length !== 4 || q.ans < 0 || q.ans > 3) { bad.push(q); continue; }
  const text = [q.q, q.why, ...q.optIdx.map(i => unq(q.file.lines[i]))];
  const why = refs(q.q) || refs(q.why) || q.optIdx.some(i => refs(unq(q.file.lines[i])));
  (why ? fixed : movable).push(q);
}
const dist = qs => { const d = [0, 0, 0, 0]; qs.forEach(q => d[q.ans]++); return d; };
const total = all.length, target = total / 4;
const fx = dist(fixed);
// assign targets to movable so that totals are as even as possible; seeded shuffle for the order
const need = fx.map(c => Math.max(0, Math.round(target) - c));
let slots = []; need.forEach((c, p) => { for (let i = 0; i < c; i++) slots.push(p); });
while (slots.length < movable.length) slots.push(slots.length % 4);
slots = slots.slice(0, movable.length);
// distribute any leftover evenly by trimming from the most common
const sh = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
sh(slots);
// avoid long runs inside a lesson is not needed; keep simple
movable.forEach((q, i) => {
  const tgt = slots[i], L = q.file.lines;
  const opts = q.optIdx.map(k => L[k]);
  const right = opts[q.ans]; const rest = opts.filter((_, k) => k !== q.ans);
  rest.splice(tgt, 0, right);
  q.optIdx.forEach((k, j) => { L[k] = rest[j]; });
  L[q.ansLine] = L[q.ansLine].replace(/\d+/, String(tgt));
  q.newAns = tgt;
});
const before = dist(all);
const after = all.map(q => ({ ans: q.newAns ?? q.ans }));
const ad = [0, 0, 0, 0]; after.forEach(q => ad[q.ans]++);
const pct = d => d.map(c => (100 * c / total).toFixed(1) + '%').join(' ');
console.log(`lessons ${FROM}-${TO}: ${total} questions; malformed (skipped): ${bad.length}`);
console.log('before A-D:', before.join('/'), pct(before));
console.log('after  A-D:', ad.join('/'), pct(ad));
console.log(`fixed (reference wording): ${fixed.length}`);
fixed.forEach(q => console.log(`  FIXED lesson ${q.n} ${path.basename(q.file.f)} line ${q.start + 1}: ${q.q.trim().slice(0, 90)}`));
bad.forEach(q => console.log(`  MALFORMED lesson ${q.n} line ${q.start + 1}`));
if (WRITE) { for (const x of files) if (x.qs.length) fs.writeFileSync(x.f, x.lines.join('\n')); }
else console.log('(dry run; pass --write)');
