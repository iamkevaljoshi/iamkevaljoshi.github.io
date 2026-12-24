#!/usr/bin/env node
// Static check for the tool-page Content-Security-Policy (P2-22). It reads a BUILT site (default _site) and, for every
// tools/<slug>/index.html, it:
//   1. extracts the CSP <meta> and parses it (a tool may opt out only if it is in EXEMPT below);
//   2. checks every script src, stylesheet/preload href, img src, iframe src and form action in the page against the policy;
//   3. checks that every inline <script> and inline event handler has a hash in script-src, and that script-src has no 'unsafe-inline';
//   4. reads each local script the page loads and flags any http(s) origin used on a network-looking line (fetch, import, Worker,
//      script/img src, or a constant named *_URL / API / JINA / MICROLINK / AXE) that the policy does not allow;
//   5. reports connect-src hosts that no script mentions (stale entries);
//   6. checks the page has exactly one WebApplication node in its JSON-LD.
// It cannot see URLs built at run time from user input (for example the audited page itself, which goes through the proxy host).
// Usage: node scripts/check-csp-sources.mjs [built-dir]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT } from './lib.mjs';

const EXEMPT = new Map([['accessibility-checker', 'renders the audited page in a sandboxed srcdoc frame, which inherits the parent policy: its inline runner script and the page\'s own images, styles and fonts would be blocked']]);
const built = path.resolve(process.argv[2] || path.join(ROOT, '_site'));
const toolsDir = path.join(built, 'tools');
if (!fs.existsSync(toolsDir)) { console.error('No built tools folder at ' + toolsDir + '. Run jekyll build first.'); process.exit(2); }

const sha = (s) => "'sha256-" + crypto.createHash('sha256').update(s, 'utf8').digest('base64') + "'";
function parseCsp(c) {
  const d = {};
  c.split(';').map((x) => x.trim()).filter(Boolean).forEach((x) => { const p = x.split(/\s+/); d[p[0].toLowerCase()] = p.slice(1); });
  return d;
}
function srcList(csp, dir) { return csp[dir] || csp['default-src'] || null; }
function allowed(list, urlStr, siteOrigin) {
  if (!list) return true;
  if (list.includes("'none'")) return false;
  let u; try { u = new URL(urlStr, siteOrigin + '/'); } catch { return false; }
  for (const e of list) {
    if (e === "'self'") { if (u.origin === siteOrigin) return true; continue; }
    if (/^[a-z][a-z0-9+.-]*:$/i.test(e)) { if (u.protocol === e.toLowerCase()) return true; continue; }
    if (e.startsWith("'")) continue;
    const m = /^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*\.)?([^/:*]+)(?::(\d+|\*))?(\/.*)?$/i.exec(e);
    if (!m) continue;
    if (m[1] && m[1].toLowerCase() + ':' !== u.protocol) continue;
    if (!m[1] && !/^https?:$/.test(u.protocol)) continue;
    const host = m[3].toLowerCase(), uh = u.hostname.toLowerCase();
    if (m[2] ? uh.endsWith('.' + host) : uh === host) return true;
  }
  return false;
}
const SITE_ORIGIN = 'https://site.invalid';
const NETWORK_LINE = /fetch\(|fetchT\(|\.jina\(|import\(|new Worker|XMLHttpRequest|sendBeacon|createElement\('(?:script|link|iframe|img)'\)|\.src\s*=|setAttribute\('src'|\b[A-Z_]*(?:URL|API|JINA|MICROLINK|AXE|ENDPOINT|CDN)[A-Z_]*\s*[=:]/;
const ORIGIN_RE = /https?:\/\/[a-z0-9][a-z0-9.-]*[a-z0-9]/gi;

const problems = []; const notes = []; const rows = [];
const add = (tool, msg) => problems.push(tool + ': ' + msg);
const slugs = fs.readdirSync(toolsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();

for (const slug of slugs) {
  const file = path.join(toolsDir, slug, 'index.html');
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  // 6. one WebApplication node
  let nWeb = 0;
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const j = JSON.parse(m[1]); const nodes = Array.isArray(j['@graph']) ? j['@graph'] : [j];
      nodes.forEach((n) => { const t = [].concat(n['@type'] || []); if (t.includes('WebApplication')) nWeb++; });
    } catch (e) { add(slug, 'JSON-LD does not parse: ' + e.message); }
  }
  if (nWeb !== 1) add(slug, 'expected exactly one WebApplication node, found ' + nWeb);

  const cm = /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/i.exec(head);
  if (!cm) {
    if (EXEMPT.has(slug)) notes.push(slug + ': no CSP (exempt: ' + EXEMPT.get(slug) + ')');
    else add(slug, 'no Content-Security-Policy meta tag');
    rows.push([slug, 'none', EXEMPT.has(slug) ? 'exempt' : 'MISSING']);
    continue;
  }
  if (EXEMPT.has(slug)) add(slug, 'is exempt but has a CSP: remove it from EXEMPT');
  const csp = parseCsp(cm[1].replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
  const before = problems.length;
  for (const need of ['default-src', 'script-src', 'connect-src', 'object-src', 'base-uri', 'form-action']) if (!csp[need]) add(slug, 'policy has no ' + need);
  if ((csp['script-src'] || []).includes("'unsafe-inline'") || (csp['script-src'] || []).includes("'unsafe-eval'")) add(slug, "script-src allows 'unsafe-inline' or 'unsafe-eval'");
  if (!(head.indexOf('Content-Security-Policy') < head.indexOf('<script'))) add(slug, 'the CSP meta must come before the first script');

  // 2. resource elements
  const check = (dir, url, what) => { if (/^(#|about:|mailto:|tel:)/.test(url)) return; if (!allowed(srcList(csp, dir), url, SITE_ORIGIN)) add(slug, what + ' ' + url + ' is not allowed by ' + dir); };
  const scripts = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1], body = m[2], src = /\bsrc="([^"]*)"/.exec(attrs);
    if (src) { check('script-src', src[1], 'script'); if (!/^https?:\/\//.test(src[1]) || src[1].startsWith(SITE_ORIGIN)) scripts.push(src[1].split('?')[0]); else if (!/\bintegrity=/.test(attrs)) add(slug, 'external script without SRI: ' + src[1]); continue; }
    if (/type="application\/(ld\+json|json)"/.test(attrs)) continue;
    if (!(csp['script-src'] || []).includes(sha(body))) add(slug, 'inline script needs a hash in script-src: ' + sha(body) + ' (' + body.trim().slice(0, 50).replace(/\s+/g, ' ') + '...)');
  }
  for (const m of html.matchAll(/\s(on[a-z]+)="([^"]*)"/gi)) {
    const val = m[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    if (!(csp['script-src'] || []).includes(sha(val)) || !(csp['script-src'] || []).includes("'unsafe-hashes'")) add(slug, 'inline handler ' + m[1] + '="' + val + '" needs unsafe-hashes plus ' + sha(val));
  }
  for (const m of html.matchAll(/<link\b([^>]*)>/gi)) {
    const rel = /\brel="([^"]*)"/.exec(m[1]), href = /\bhref="([^"]*)"/.exec(m[1]);
    if (!rel || !href) continue;
    const r = rel[1].toLowerCase();
    if (/(^| )(canonical|me|sitemap|alternate|author|license|next|prev)( |$)/.test(r)) continue;
    const as = /\bas="([^"]*)"/.exec(m[1]);
    const dir = r.includes('stylesheet') ? 'style-src' : r.includes('preload') ? ({ font: 'font-src', script: 'script-src', style: 'style-src', image: 'img-src', fetch: 'connect-src' }[as && as[1]] || 'default-src') : r.includes('icon') ? 'img-src' : 'default-src';
    check(dir, href[1], 'link rel=' + r);
  }
  for (const m of html.matchAll(/<img\b[^>]*\bsrc="([^"]*)"/gi)) check('img-src', m[1], 'img');
  for (const m of html.matchAll(/<iframe\b[^>]*\bsrc="([^"]*)"/gi)) check('frame-src', m[1], 'iframe');
  for (const m of html.matchAll(/<form\b[^>]*\baction="([^"]*)"/gi)) check('form-action', m[1], 'form action');

  // 4. origins in the local scripts
  const mentioned = new Set();
  // Some files are shared libraries that carry code for services only some tools call: kit.js (Jina proxy) and tokens.js (Anthropic and
  // Gemini counting). Their origins only count when a script on this page actually calls them.
  const texts = {}; scripts.forEach((s) => { const f = path.join(built, s.startsWith('/') ? s : path.join('tools', slug, s)); if (fs.existsSync(f)) texts[path.basename(f)] = fs.readFileSync(f, 'utf8'); });
  const others = (name) => Object.entries(texts).filter(([k]) => k !== name).map(([, v]) => v).join('\n');
  const sharedCalled = { 'kit.js': () => /\.jina\(|\bK\.fetchT|fetchT\(/.test(others('kit.js')), 'tokens.js': () => 'tokens-ui.js' in texts };
  for (const s of scripts) {
    const f = path.join(built, s.startsWith('/') ? s : path.join('tools', slug, s));
    if (!fs.existsSync(f)) { add(slug, 'script file not found in build: ' + s); continue; }
    const base = path.basename(f);
    const skipShared = sharedCalled[base] && !sharedCalled[base]();
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      for (const o of line.match(ORIGIN_RE) || []) {
        mentioned.add(new URL(o).origin);
        if (skipShared || !NETWORK_LINE.test(line)) continue;
        const isScript = /import\(|createElement\('script'\)|\bAXE\b|\.js['"]/.test(line);
        const isFetch = /fetch\(|fetchT\(|\.jina\(|\bJINA\b|MICROLINK|ANTHROPIC|googleapis\.com\/(pagespeed|v1beta)/i.test(line);
        const dir = isScript && !isFetch ? 'script-src' : 'connect-src';
        if (!allowed(csp[dir], o, SITE_ORIGIN)) add(slug, base + ':' + (i + 1) + ' uses ' + o + ' but ' + dir + ' does not allow it');
      }
    });
  }
  // 5. stale connect-src hosts
  for (const e of csp['connect-src'] || []) {
    if (e.startsWith("'") || !/^https?:/.test(e)) continue;
    const used = [...mentioned].some((o) => allowed([e], o, SITE_ORIGIN));
    if (!used) notes.push(slug + ': connect-src ' + e + ' is not named literally in its scripts (fine for redirect targets such as storage.googleapis.com and *.hf.co)');
  }
  rows.push([slug, 'yes', problems.length === before ? 'ok' : 'PROBLEMS']);
}

console.log('tool pages checked: ' + rows.length);
console.log(rows.map((r) => r[0].padEnd(38) + 'CSP ' + r[1].padEnd(5) + r[2]).join('\n'));
if (notes.length) console.log('\nNotes:\n  ' + notes.join('\n  '));
if (problems.length) { console.log('\nProblems (' + problems.length + '):\n  ' + problems.join('\n  ')); process.exit(1); }
console.log('\nNo problems found.');
