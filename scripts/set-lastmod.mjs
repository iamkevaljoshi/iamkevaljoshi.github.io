#!/usr/bin/env node
/**
 * set-lastmod.mjs: write `last_modified_at: YYYY-MM-DD` into front matter from git history.
 *
 * Usage:
 *   node scripts/set-lastmod.mjs            dry run for posts (prints what would change)
 *   node scripts/set-lastmod.mjs --write    apply to posts
 *   node scripts/set-lastmod.mjs --write --pages --lessons   also pages / _learn lessons
 *
 * Rules (read-only git; never touches date, slug or any other key):
 *   - date = `git log -1 --format=%cs <BASE>..HEAD -- <file>` (BASE defaults to 1aabb1a,
 *     override with --base=<rev>). No commit after BASE: the key is left out.
 *   - Files with uncommitted changes get today's date.
 *   - If the result is earlier than the post's own `date:` (future-dated posts), the key is omitted.
 *   - jekyll-sitemap and schema.html (dateModified) read this key; the post layout shows "Updated".
 * Run it before committing a batch of edits, then commit the result.
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const write = args.includes('--write');
const baseArg = args.find((a) => a.startsWith('--base='));
const base = baseArg ? baseArg.slice(7) : '1aabb1a';
const today = new Date().toISOString().slice(0, 10);
const git = (a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' });

const dirs = ['_posts'];
if (args.includes('--lessons')) dirs.push('_learn');
const files = [];
const walk = (d) => {
  for (const e of readdirSync(join(root, d), { withFileTypes: true })) {
    const p = `${d}/${e.name}`;
    if (e.isDirectory()) walk(p);
    else if (/\.(md|html)$/.test(e.name)) files.push(p);
  }
};
dirs.forEach(walk);
if (args.includes('--pages')) {
  for (const e of readdirSync(root)) if (/^[a-z0-9-]+\.(md|html)$/.test(e) && e !== 'README.md') files.push(e);
}

const dirty = new Set(
  git(['status', '--porcelain']).split('\n').filter(Boolean).map((l) => l.slice(3).trim().replace(/^"|"$/g, '')),
);

// One git call: newest-first log, first sighting of a path is its latest commit date.
const latest = new Map();
{
  let cur = '';
  for (const line of git(['log', '--format=@@%cs', '--name-only', '--no-renames', `${base}..HEAD`]).split('\n')) {
    if (line.startsWith('@@')) cur = line.slice(2);
    else if (line && !latest.has(line)) latest.set(line, cur);
  }
}

let set = 0, same = 0, omitted = 0;
for (const f of files) {
  const src = readFileSync(join(root, f), 'utf8');
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) continue;
  const fm = m[1];
  const dm = fm.match(/^date:\s*(\d{4}-\d{2}-\d{2})/m);
  let d = dirty.has(f) ? today : latest.get(f) || '';
  if (!d || (dm && d < dm[1])) { omitted++; continue; }
  const cur = fm.match(/^last_modified_at:\s*(.*)$/m);
  if (cur && cur[1].trim() === d) { same++; continue; }
  let out;
  if (cur) out = src.replace(/^last_modified_at:.*$/m, `last_modified_at: ${d}`);
  else if (dm) out = src.replace(/^(date:.*)$/m, `$1\nlast_modified_at: ${d}`);
  else out = src.replace(/^---\r?\n/, `---\nlast_modified_at: ${d}\n`);
  console.log(`${write ? 'set' : 'would set'} ${f} -> ${d}`);
  if (write) writeFileSync(join(root, f), out);
  set++;
}
console.log(`${set} ${write ? 'updated' : 'to update'}, ${same} unchanged, ${omitted} omitted (no later commit or future-dated)`);
