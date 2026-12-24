#!/usr/bin/env node
// Internal link and image checker for a built Jekyll folder.
// Usage: node scripts/check-links.mjs <built-dir> [<built-dir> ...] [--anchors]
// Ignores anything inside <pre>, <code>, <script>, <style>, <textarea> and HTML comments.
import fs from 'node:fs';
import path from 'node:path';
import { isMain, listFiles, Report } from './lib.mjs';

const SITE_HOSTS = ['iamkevaljoshi.github.io'];

export function stripIgnored(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(pre|code|script|style|textarea)\b[\s\S]*?<\/\1\s*>/gi, '');
}

// Returns [{attr, url}] for href/src/srcset/poster/data-src in non-ignored markup.
export function extractRefs(html) {
  const clean = stripIgnored(html);
  const refs = [];
  const re = /<([a-zA-Z][\w-]*)\b([^>]*)>/g; let m;
  while ((m = re.exec(clean))) {
    const tag = m[1].toLowerCase(), attrs = m[2];
    const ar = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g; let a;
    while ((a = ar.exec(attrs))) {
      const name = a[1].toLowerCase(), val = (a[2] ?? a[3] ?? a[4] ?? '').trim();
      if (name === 'href' && (tag === 'a' || tag === 'link' || tag === 'area')) refs.push({ tag, attr: name, url: val });
      else if (name === 'src' || name === 'poster' || name === 'data-src') refs.push({ tag, attr: name, url: val });
      else if (name === 'srcset') for (const part of val.split(',')) { const u = part.trim().split(/\s+/)[0]; if (u) refs.push({ tag, attr: name, url: u }); }
    }
  }
  return refs;
}

export function ids(html) {
  const set = new Set(); const re = /\s(?:id|name)\s*=\s*(?:"([^"]*)"|'([^']*)')/g; let m;
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  while ((m = re.exec(clean))) set.add(m[1] ?? m[2]);
  return set;
}

// Classify a URL: returns null if external/ignored, else {pathname, hash}
export function internalTarget(url, fromRel) {
  if (url === '' || url === '#') return null;
  if (/^(mailto|tel|javascript|data|blob|sms):/i.test(url)) return null;
  let u = url;
  if (/^\/\//.test(u)) { const h = u.slice(2).split('/')[0]; if (!SITE_HOSTS.includes(h)) return null; u = u.slice(2 + h.length) || '/'; }
  else if (/^[a-z][a-z0-9+.-]*:/i.test(u)) {
    let parsed; try { parsed = new URL(u); } catch { return null; }
    if (!SITE_HOSTS.includes(parsed.host)) return null;
    u = parsed.pathname + parsed.search + parsed.hash;
  }
  let hash = '', q = u.indexOf('#');
  if (q >= 0) { hash = u.slice(q + 1); u = u.slice(0, q); }
  q = u.indexOf('?'); if (q >= 0) u = u.slice(0, q);
  let pathname;
  if (u === '') pathname = '/' + fromRel.replace(/\\/g, '/');
  else if (u.startsWith('/')) pathname = u;
  else pathname = path.posix.join('/', path.posix.dirname(fromRel.replace(/\\/g, '/')), u);
  try { pathname = decodeURI(pathname); } catch { /* keep */ }
  return { pathname, hash };
}

export function resolveFile(dir, pathname) {
  const base = path.join(dir, pathname);
  const cands = pathname.endsWith('/') ? [path.join(base, 'index.html')] : [base, base + '.html', path.join(base, 'index.html')];
  for (const c of cands) { try { if (fs.statSync(c).isFile()) return c; } catch { /* next */ } }
  return null;
}

export function run(dir, { anchors = false } = {}) {
  const rep = new Report('links ' + dir);
  const htmlFiles = listFiles(dir, ['.html']);
  const idCache = new Map();
  let refCount = 0;
  for (const f of htmlFiles) {
    const fromRel = path.relative(dir, f);
    const html = fs.readFileSync(f, 'utf8');
    for (const r of extractRefs(html)) {
      const t = internalTarget(r.url, fromRel);
      if (!t) continue;
      refCount++;
      const target = resolveFile(dir, t.pathname);
      const label = `${r.tag}[${r.attr}] ${r.url}`;
      if (!target) { rep.error(fromRel, 0, `broken: ${label}`); continue; }
      if (anchors && t.hash && target.endsWith('.html')) {
        if (!idCache.has(target)) idCache.set(target, ids(fs.readFileSync(target, 'utf8')));
        if (!idCache.get(target).has(t.hash) && !idCache.get(target).has(decodeURIComponent(t.hash))) rep.warn(fromRel, 0, `missing anchor: ${label}`);
      }
    }
  }
  rep.checked = { files: htmlFiles.length, refs: refCount };
  return rep;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const dirs = args.filter(a => !a.startsWith('--'));
  if (!dirs.length) { console.error('usage: check-links.mjs <built-dir> [...] [--anchors]'); process.exit(2); }
  let bad = 0;
  for (const d of dirs) {
    if (!fs.existsSync(d)) { console.error('no such folder: ' + d); process.exit(2); }
    const rep = run(path.resolve(d), { anchors: args.includes('--anchors') });
    rep.print(80);
    console.log(`  (${rep.checked.files} pages, ${rep.checked.refs} internal references)`);
    bad += rep.errors.length;
  }
  process.exit(bad ? 1 : 0);
}
