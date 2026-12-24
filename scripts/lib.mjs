// Shared helpers for the site check scripts. Pure Node, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------- minimal YAML (the subset this site uses) ----------

function stripComment(s) {
  // remove " # comment" outside quotes
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '\\' && q === '"') i++; else if (c === q) q = null; }
    else if (c === '"' || c === "'") q = c;
    else if (c === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i).trimEnd();
  }
  return s;
}

function splitTop(s, sep) {
  const out = []; let depth = 0, q = null, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === '\\' && q === '"') { cur += s[++i] || ''; } else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '[' || c === '{') depth++;
    if (c === ']' || c === '}') depth--;
    if (c === sep && depth === 0) { out.push(cur); cur = ''; } else cur += c;
  }
  if (cur.trim() !== '' || out.length) out.push(cur);
  return out;
}

export function parseScalar(raw) {
  const s = raw.trim();
  if (s === '') return null;
  if (s[0] === '"' && s[s.length - 1] === '"' && s.length > 1) {
    try { return JSON.parse(s); } catch { return s.slice(1, -1).replace(/\\"/g, '"'); }
  }
  if (s[0] === "'" && s[s.length - 1] === "'" && s.length > 1) return s.slice(1, -1).replace(/''/g, "'");
  if (s[0] === '[' && s[s.length - 1] === ']') {
    return splitTop(s.slice(1, -1), ',').map(x => x.trim()).filter(x => x !== '').map(parseScalar);
  }
  if (s[0] === '{' && s[s.length - 1] === '}') {
    const o = {};
    for (const part of splitTop(s.slice(1, -1), ',')) {
      const m = splitKey(part.trim());
      if (m) o[m.key] = parseScalar(m.rest);
    }
    return o;
  }
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null' || s === '~') return null;
  if (/^-?\d+$/.test(s)) return Number(s);
  if (/^-?\d*\.\d+$/.test(s)) return Number(s);
  return s;
}

// "key: rest" -> {key, rest}; respects quoted keys loosely
function splitKey(s) {
  const m = /^("[^"]*"|'[^']*'|[^\s:'"{\[][^:]*?)\s*:(?:\s+(.*)|\s*)$/.exec(s);
  if (!m) return null;
  return { key: m[1].replace(/^["']|["']$/g, ''), rest: m[2] === undefined ? '' : m[2] };
}

export function parseYaml(text) {
  const lines = [];
  for (const raw of text.split(/\r?\n/)) {
    if (/^\s*$/.test(raw) || /^\s*#/.test(raw)) { lines.push({ blank: true, raw }); continue; }
    lines.push({ indent: raw.match(/^ */)[0].length, text: raw.trim(), raw });
  }
  let pos = 0;
  const skipBlank = () => { while (pos < lines.length && lines[pos].blank) pos++; };

  function parseBlock(indent) {
    skipBlank();
    if (pos >= lines.length) return null;
    return lines[pos].text.startsWith('- ') || lines[pos].text === '-' ? parseList(lines[pos].indent) : parseMap(lines[pos].indent);
  }

  function parseBlockScalar(parentIndent) {
    const buf = [];
    while (pos < lines.length && (lines[pos].blank || lines[pos].indent > parentIndent)) {
      buf.push(lines[pos].blank ? '' : lines[pos].raw.trim());
      pos++;
    }
    return buf.join('\n').trim();
  }

  function parseValue(rest, indent) {
    const r = stripComment(rest).trim();
    if (/^[|>][-+]?$/.test(r)) return parseBlockScalar(indent);
    if (r === '') {
      const save = pos; skipBlank();
      if (pos < lines.length && (lines[pos].indent > indent || (lines[pos].indent === indent && lines[pos].text.startsWith('- ')))) {
        return parseBlock(lines[pos].indent);
      }
      pos = save; return null;
    }
    // multi-line flow collections are not used on this site
    return parseScalar(r);
  }

  function parseMap(indent, first) {
    const obj = {};
    if (first) {
      const kv = splitKey(first.text);
      if (kv) obj[kv.key] = parseValue(kv.rest, first.indent);
    }
    while (true) {
      skipBlank();
      if (pos >= lines.length) break;
      const ln = lines[pos];
      if (ln.indent < indent || ln.indent > indent && !first) break;
      if (ln.indent !== indent || ln.text.startsWith('- ')) break;
      const kv = splitKey(ln.text);
      pos++;
      if (!kv) continue;
      obj[kv.key] = parseValue(kv.rest, indent);
    }
    return obj;
  }

  function parseList(indent) {
    const arr = [];
    while (true) {
      skipBlank();
      if (pos >= lines.length) break;
      const ln = lines[pos];
      if (ln.indent !== indent || !(ln.text.startsWith('- ') || ln.text === '-')) break;
      pos++;
      const after = ln.text.slice(1).trim();
      const itemIndent = indent + (ln.text.length - ln.text.slice(1).trimStart().length);
      if (after === '') { arr.push(parseBlock(indent + 1)); continue; }
      const kv = !/^["'\[{]/.test(after) ? splitKey(after) : null;
      if (kv) {
        // map item: first key on the dash line, remaining keys at itemIndent
        const obj = {};
        obj[kv.key] = parseValue(kv.rest, itemIndent);
        skipBlank();
        while (pos < lines.length && lines[pos].indent === itemIndent && !lines[pos].text.startsWith('- ')) {
          const k2 = splitKey(lines[pos].text); pos++;
          if (k2) obj[k2.key] = parseValue(k2.rest, itemIndent);
          skipBlank();
        }
        arr.push(obj);
      } else {
        arr.push(parseScalar(stripComment(after)));
      }
    }
    return arr;
  }

  return parseMap(lines.find(l => !l.blank)?.indent ?? 0);
}

// Split a source file into front matter object and body. Returns {data, body, fmLines} or null.
export function parseFrontMatter(src) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(src);
  if (!m) return null;
  const fmLines = m[0].split('\n').length - 1;
  return { data: parseYaml(m[1]), body: src.slice(m[0].length), fmLines, raw: m[1] };
}

// ---------- file walking ----------

export function listFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (!exts || exts.includes(path.extname(e.name))) out.push(p);
    }
  };
  walk(dir);
  return out.sort();
}

export function sourceFiles(root, dirs, exts = ['.md', '.html']) {
  return dirs.flatMap(d => listFiles(path.join(root, d), exts));
}

export const rel = (root, p) => path.relative(root, p);

// ---------- code-block handling ----------

// Returns array of {text, inCode, line} for each line of a Markdown body, with fenced code flagged.
export function markLines(body, startLine = 1) {
  const out = []; let fence = null;
  body.split(/\r?\n/).forEach((text, i) => {
    const line = startLine + i;
    const m = /^\s{0,3}(`{3,}|~{3,})/.exec(text);
    if (fence) {
      out.push({ text, inCode: true, line });
      if (m && m[1][0] === fence.ch && m[1].length >= fence.len && /^\s{0,3}(`{3,}|~{3,})\s*$/.test(text)) fence = null;
    } else if (m) {
      fence = { ch: m[1][0], len: m[1].length };
      out.push({ text, inCode: true, line });
    } else out.push({ text, inCode: false, line });
  });
  return out;
}

// Remove inline code spans, URLs and HTML tags from prose text.
export function prose(text) {
  return text
    .replace(/`[^`]*`/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\]\([^)]*\)/g, '] ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\{%[^%]*%\}|\{\{[^}]*\}\}/g, ' ');
}

// ---------- reporting ----------

export class Report {
  constructor(name) { this.name = name; this.errors = []; this.warnings = []; }
  error(file, line, msg) { this.errors.push({ file, line, msg }); }
  warn(file, line, msg) { this.warnings.push({ file, line, msg }); }
  print(limit = 50) {
    const fmt = (lvl, x) => `  ${lvl} ${x.file}${x.line ? ':' + x.line : ''}  ${x.msg}`;
    for (const x of this.errors.slice(0, limit)) console.log(fmt('ERROR', x));
    if (this.errors.length > limit) console.log(`  ... ${this.errors.length - limit} more errors`);
    for (const x of this.warnings.slice(0, limit)) console.log(fmt('warn ', x));
    if (this.warnings.length > limit) console.log(`  ... ${this.warnings.length - limit} more warnings`);
    console.log(`${this.name}: ${this.errors.length} error(s), ${this.warnings.length} warning(s)`);
  }
}

export function argRoot(args) {
  const i = args.indexOf('--root');
  return i >= 0 ? path.resolve(args[i + 1]) : ROOT;
}

export function isMain(metaUrl) {
  return process.argv[1] && fileURLToPath(metaUrl) === path.resolve(process.argv[1]);
}
