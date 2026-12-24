#!/usr/bin/env node
// Front-matter linter. Usage: node scripts/check-front-matter.mjs [--root dir]
import fs from 'node:fs';
import path from 'node:path';
import { argRoot, isMain, parseFrontMatter, Report, rel, sourceFiles } from './lib.mjs';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(s) {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

// Jekyll accepts "2026-11-23 22:30:00 +0530" and "2026-11-23". Returns a Date or null.
export function parseJekyllDate(v) {
  if (v instanceof Date) return v;
  const s = String(v).trim();
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2})?))?\s*(Z|[+-]\d{2}:?\d{2})?$/.exec(s);
  if (!m) return null;
  let tz = m[3] || 'Z';
  if (/^[+-]\d{4}$/.test(tz)) tz = tz.slice(0, 3) + ':' + tz.slice(3);
  const time = m[2] ? (m[2].length === 5 ? m[2] + ':00' : m[2]) : '00:00:00';
  const d = new Date(`${m[1]}T${time}${tz}`);
  return isNaN(d) ? null : d;
}

export function checkLesson(fm, add) {
  const d = fm.description;
  if (typeof d !== 'string' || d.trim() === '') add('error', 'lesson has no description');
  else if ([...d].length > 160) add('error', `lesson description is ${[...d].length} characters (max 160)`);
  if (fm.quiz !== undefined && fm.quiz !== null) {
    if (!Array.isArray(fm.quiz)) add('error', 'quiz is not a list');
    else fm.quiz.forEach((q, i) => {
      const n = i + 1;
      if (!q || typeof q !== 'object') return add('error', `quiz ${n} is not a map`);
      if (!Array.isArray(q.options) || q.options.length !== 4) add('error', `quiz ${n} has ${Array.isArray(q.options) ? q.options.length : 0} options (need exactly 4)`);
      if (!Number.isInteger(q.answer)) add('error', `quiz ${n} answer is not an integer`);
      else if (!Array.isArray(q.options) || q.answer < 0 || q.answer >= q.options.length) add('error', `quiz ${n} answer ${q.answer} is out of range`);
      if (!q.q) add('error', `quiz ${n} has no question`);
    });
  }
}

export function run(root = process.cwd(), now = new Date()) {
  const rep = new Report('front-matter');
  const topics = new Set(sourceFiles(root, ['_topics']).map(f => path.basename(f).replace(/\.\w+$/, '')));
  const orders = new Map();

  const files = sourceFiles(root, ['_posts', '_tools', '_learn', '_topics', '_work']);
  for (const f of files) {
    const r = rel(root, f);
    let parsed;
    try { parsed = parseFrontMatter(fs.readFileSync(f, 'utf8')); } catch (e) { rep.error(r, 0, 'front matter did not parse: ' + e.message); continue; }
    if (!parsed) { rep.error(r, 0, 'no front matter'); continue; }
    const fm = parsed.data;
    const add = (lvl, msg) => rep[lvl === 'error' ? 'error' : 'warn'](r, 0, msg);

    if (fm.last_reviewed !== undefined && fm.last_reviewed !== null && !validDate(String(fm.last_reviewed))) {
      add('error', `last_reviewed "${fm.last_reviewed}" is not a valid YYYY-MM-DD date`);
    }

    if (r.startsWith('_posts' + path.sep)) {
      if (!fm.category) add('error', 'post has no category');
      else if (!topics.has(String(fm.category))) add('error', `category "${fm.category}" is not in _topics/ (${[...topics].join(', ')})`);
      if (!fm.date) add('error', 'post has no date');
    } else if (r.startsWith('_tools' + path.sep)) {
      if (!fm.category) add('error', 'tool has no category');
      if (fm.added === undefined || fm.added === null) add('error', 'tool has no added date');
      else {
        const d = parseJekyllDate(fm.added);
        if (!d) add('error', `tool added "${fm.added}" is not a valid date`);
        else if (d > now) add('error', `tool added "${fm.added}" is in the future`);
      }
      if (!Number.isInteger(fm.order)) add('error', `tool order "${fm.order}" is not an integer`);
      else {
        if (orders.has(fm.order)) add('error', `tool order ${fm.order} is also used by ${orders.get(fm.order)}`);
        else orders.set(fm.order, r);
      }
    } else if (r.startsWith('_learn' + path.sep)) {
      checkLesson(fm, add);
    }
  }
  return rep;
}

if (isMain(import.meta.url)) {
  const rep = run(argRoot(process.argv.slice(2)));
  rep.print();
  process.exit(rep.errors.length ? 1 : 0);
}
