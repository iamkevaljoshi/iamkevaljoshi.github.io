#!/usr/bin/env node
// Runs the source checks (front matter, tool FAQ, Liquid in code, spelling) and, for each built
// folder given with --links, the internal link checker.
// Usage: node scripts/check-all.mjs [--links <built-dir>]... [--anchors] [--root dir]
// Exit code is 1 only when an error-level check fails. Spelling is a warning and never fails the run.
import fs from 'node:fs';
import path from 'node:path';
import { argRoot, isMain } from './lib.mjs';
import * as frontMatter from './check-front-matter.mjs';
import * as faq from './check-tool-faq.mjs';
import * as liquid from './check-liquid-in-code.mjs';
import * as spelling from './check-spelling.mjs';
import * as links from './check-links.mjs';

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const root = argRoot(args);
  const builds = [];
  args.forEach((a, i) => { if (a === '--links' && args[i + 1]) builds.push(args[i + 1]); });
  let errors = 0, warnings = 0;
  const reports = [frontMatter.run(root), faq.run(root), liquid.run(root), spelling.run(root)];
  for (const b of builds) {
    if (!fs.existsSync(b)) { console.error('no such build folder: ' + b); process.exit(2); }
    reports.push(links.run(path.resolve(b), { anchors: args.includes('--anchors') }));
  }
  for (const r of reports) { r.print(Number(process.env.CHECK_LIMIT) || 15); errors += r.errors.length; warnings += r.warnings.length; console.log(''); }
  console.log(`TOTAL: ${errors} error(s), ${warnings} warning(s)`);
  process.exit(errors ? 1 : 0);
}
