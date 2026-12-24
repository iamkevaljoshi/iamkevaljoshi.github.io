#!/usr/bin/env node
// Finds {{ or {% inside fenced code that is not wrapped in {% raw %} ... {% endraw %}.
// Liquid runs before Markdown, so unwrapped braces in code samples are evaluated and vanish or break the build.
import fs from 'node:fs';
import { argRoot, isMain, markLines, parseFrontMatter, Report, rel, sourceFiles } from './lib.mjs';

export function findUnwrapped(body, startLine = 1) {
  const hits = []; let raw = false;
  for (const ln of markLines(body, startLine)) {
    const t = ln.text;
    // walk the line, toggling raw state on raw/endraw tags, and look for other Liquid openers while not raw
    const re = /\{%-?\s*(raw|endraw)\s*-?%\}|\{\{|\{%/g; let m;
    while ((m = re.exec(t))) {
      if (m[1] === 'raw') raw = true;
      else if (m[1] === 'endraw') raw = false;
      else if (!raw && ln.inCode) { hits.push({ line: ln.line, text: t.trim().slice(0, 90) }); break; }
    }
  }
  return hits;
}

// In .html sources (tools), look inside <pre> and <code> elements instead of Markdown fences.
export function findUnwrappedHtml(body, startLine = 1) {
  const hits = [];
  const re = /<(pre|code)\b[\s\S]*?<\/\1>/gi; let m;
  while ((m = re.exec(body))) {
    const before = body.slice(0, m.index);
    const lineOf = n => startLine + (body.slice(0, n).match(/\n/g) || []).length;
    const chunk = m[0].replace(/\{%-?\s*raw\s*-?%\}[\s\S]*?\{%-?\s*endraw\s*-?%\}/g, '');
    const q = /\{\{|\{%/.exec(chunk);
    if (q) hits.push({ line: lineOf(m.index), text: chunk.slice(q.index, q.index + 80).replace(/\s+/g, ' ') });
  }
  return hits;
}

export function run(root = process.cwd()) {
  const rep = new Report('liquid-in-code');
  for (const f of sourceFiles(root, ['_posts', '_learn', '_tools'])) {
    const src = fs.readFileSync(f, 'utf8');
    const p = parseFrontMatter(src);
    const body = p ? p.body : src;
    const start = (p ? p.fmLines : 0) + 1;
    const found = f.endsWith('.html') ? findUnwrappedHtml(body, start) : findUnwrapped(body, start);
    for (const h of found) rep.error(rel(root, f), h.line, `Liquid in code not wrapped in raw tags: ${h.text}`);
  }
  return rep;
}

if (isMain(import.meta.url)) {
  const rep = run(argRoot(process.argv.slice(2)));
  rep.print();
  process.exit(rep.errors.length ? 1 : 0);
}
