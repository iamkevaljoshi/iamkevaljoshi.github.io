#!/usr/bin/env node
// Tool FAQ check: _layouts/tool.html prints FAQ text with escape_once, so write literal angle brackets as &lt; and &gt; (a raw "<x" would be flagged).
import fs from 'node:fs';
import { argRoot, isMain, parseFrontMatter, Report, rel, sourceFiles } from './lib.mjs';

export function faqProblems(faq) {
  const out = [];
  if (faq === undefined || faq === null) return out;
  if (!Array.isArray(faq)) return ['faq is not a list'];
  faq.forEach((f, i) => {
    if (!f || typeof f !== 'object') return out.push(`faq ${i + 1} is not a map`);
    for (const k of ['q', 'a']) {
      const v = f[k];
      if (typeof v !== 'string' || v.trim() === '') out.push(`faq ${i + 1} has no ${k}`);
      else if (/<[a-zA-Z]/.test(v)) out.push(`faq ${i + 1} ${k} contains a raw "<${/<([a-zA-Z][^\s>]*)/.exec(v)[1]}": write &lt; or reword`);
    }
  });
  return out;
}

export function run(root = process.cwd()) {
  const rep = new Report('tool-faq');
  for (const f of sourceFiles(root, ['_tools'])) {
    let p; try { p = parseFrontMatter(fs.readFileSync(f, 'utf8')); } catch (e) { rep.error(rel(root, f), 0, 'front matter did not parse'); continue; }
    if (!p) continue;
    for (const msg of faqProblems(p.data.faq)) rep.error(rel(root, f), 0, msg);
  }
  return rep;
}

if (isMain(import.meta.url)) {
  const rep = run(argRoot(process.argv.slice(2)));
  rep.print();
  process.exit(rep.errors.length ? 1 : 0);
}
