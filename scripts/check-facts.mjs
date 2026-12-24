#!/usr/bin/env node
// Time-sensitive facts register check (plan item P3-01).
// Reads _data/facts.yml and WARNS (exit code 0) when
//   - a fact's review_by date has passed (or is within 14 days: "due soon"), or
//   - a file in used_in no longer contains the fact's value string, or no longer exists.
// A malformed register (missing id, value, review_by or used_in, bad date, duplicate id) is an ERROR (exit 1),
// because that means the register itself is broken rather than out of date.
// Usage: node scripts/check-facts.mjs [--root dir] [--today YYYY-MM-DD] [--soon days]
import fs from 'node:fs';
import path from 'node:path';
import { argRoot, isMain, parseYaml, Report } from './lib.mjs';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = s => typeof s === 'string' && DATE_RE.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const DAY = 86400000;

// facts.yml is a top-level list; lib's parseYaml wants a top-level map, so nest it under a key.
export function parseFacts(text) {
  const nested = 'facts:\n' + text.split(/\r?\n/).map(l => (l.trim() === '' ? l : '  ' + l)).join('\n');
  const list = parseYaml(nested).facts;
  return Array.isArray(list) ? list : [];
}

// Pure check. `readFile(relPath)` returns file text or null when the file is missing.
export function checkFacts(facts, { today, readFile, soonDays = 14 }) {
  const rep = new Report('facts');
  const t0 = Date.parse(today + 'T00:00:00Z');
  const seen = new Set();
  const cache = new Map();
  const read = p => { if (!cache.has(p)) cache.set(p, readFile(p)); return cache.get(p); };
  facts.forEach((f, i) => {
    const id = f && f.id ? String(f.id) : `#${i + 1}`;
    const at = '_data/facts.yml';
    if (!f || !f.id) return rep.error(at, 0, `fact ${id} has no id`);
    if (seen.has(id)) rep.error(at, 0, `duplicate fact id ${id}`);
    seen.add(id);
    if (typeof f.value !== 'string' || f.value === '') rep.error(at, 0, `${id}: value is missing`);
    if (!Array.isArray(f.used_in) || f.used_in.length === 0) rep.error(at, 0, `${id}: used_in is missing or empty`);
    if (!isDate(f.review_by)) { rep.error(at, 0, `${id}: review_by is not a YYYY-MM-DD date`); }
    else {
      const days = Math.round((Date.parse(f.review_by + 'T00:00:00Z') - t0) / DAY);
      const where = Array.isArray(f.used_in) ? f.used_in.join(', ') : '';
      if (days < 0) rep.warn(at, 0, `${id}: review_by ${f.review_by} passed ${-days} day(s) ago. Re-check: ${f.source || 'no source recorded'}. Files: ${where}`);
      else if (days <= soonDays) rep.warn(at, 0, `${id}: review_by ${f.review_by} is due in ${days} day(s). Re-check: ${f.source || 'no source recorded'}. Files: ${where}`);
    }
    if (isDate(f.as_of) === false) rep.error(at, 0, `${id}: as_of is not a YYYY-MM-DD date`);
    for (const file of Array.isArray(f.used_in) ? f.used_in : []) {
      const text = typeof f.value === 'string' && f.value ? read(file) : undefined;
      if (text === undefined) continue;
      if (text === null) rep.warn(file, 0, `${id}: cited file does not exist`);
      else if (!text.includes(f.value)) rep.warn(file, 0, `${id}: file no longer contains the value "${f.value}". The fact may have changed or moved`);
    }
  });
  return rep;
}

export function run(root = process.cwd(), opts = {}) {
  const today = opts.today || new Date().toISOString().slice(0, 10);
  const file = path.join(root, '_data', 'facts.yml');
  if (!fs.existsSync(file)) { const r = new Report('facts'); r.error('_data/facts.yml', 0, 'register not found'); return r; }
  const facts = parseFacts(fs.readFileSync(file, 'utf8'));
  const readFile = p => { const f = path.join(root, p); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
  return checkFacts(facts, { today, readFile, soonDays: opts.soonDays ?? 14 });
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const arg = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const rep = run(argRoot(args), { today: arg('--today'), soonDays: arg('--soon') ? Number(arg('--soon')) : undefined });
  rep.print(Number(process.env.CHECK_LIMIT) || 50);
  // Stale or moved facts only warn. Only a broken register fails the run.
  process.exit(rep.errors.length ? 1 : 0);
}
