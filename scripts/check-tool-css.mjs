#!/usr/bin/env node
// Checks the tool stylesheet split (P2-11) against a BUILT site (default _site). For every tools/<slug>/index.html it:
//   - collects the class names the page and its scripts can produce (class="..." attributes, string literals in the loaded scripts,
//     and literal prefix + literal suffix concatenations such as 'me-' + tone);
//   - loads the stylesheets the page links (site.css plus its styles: sheets, from the <link> tags);
//   - reports (MISMATCH) every class that is styled somewhere in assets/css/tools*.css but not in a sheet this page loads, and
//     (UNUSED) every tools-*.css sheet the page loads that has no rule it can use.
// With --original <file> it also checks that every selector of the original single tools.css still exists in the new sheets.
// Usage: node scripts/check-tool-css.mjs [built-dir] [--original path/to/old-tools.css]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

const args = process.argv.slice(2);
const oi = args.indexOf('--original');
const originalFile = oi > -1 ? args.splice(oi, 2)[1] : null;
const built = path.resolve(args[0] || path.join(ROOT, '_site'));
if (!fs.existsSync(path.join(built, 'tools'))) { console.error('No built tools folder at ' + built + '/tools. Build the site first (jekyll build -d <dir>) and pass the folder: node scripts/check-tool-css.mjs <dir> [--original <old tools.css>]'); process.exit(2); }
const cssDir = path.join(ROOT, 'assets/css');
function parse(css){ // top-level chunks with comments
  const chunks=[];let i=0;const n=css.length;
  while(i<n){
    const ws=css.slice(i).match(/^\s+/);if(ws){i+=ws[0].length;continue}
    if(css.startsWith('/*',i)){const e=css.indexOf('*/',i)+2;chunks.push({type:'comment',text:css.slice(i,e)});i=e;continue}
    // read prelude until { or ;
    let j=i,depth=0,q=null;
    while(j<n){const c=css[j];if(q){if(c==='\\')j++;else if(c===q)q=null}else if(c==='"'||c==="'")q=c;else if(c==='{')break;else if(c===';'&&depth===0)break;j++}
    if(css[j]===';'){chunks.push({type:'at',text:css.slice(i,j+1)});i=j+1;continue}
    let d=0;let k=j;q=null;
    while(k<n){const c=css[k];if(q){if(c==='\\')k++;else if(c===q)q=null}else if(c==='"'||c==="'")q=c;else if(c==='{')d++;else if(c==='}'){d--;if(d===0){k++;break}}else if(c==='/'&&css[k+1]==='*'){k=css.indexOf('*/',k)+1}k++}
    const text=css.slice(i,k);const prelude=css.slice(i,j).trim();
    chunks.push({type:prelude.startsWith('@')?'atrule':'rule',prelude,text});i=k;
  }
  return chunks;
}
function selectorsOf(chunk){ // returns list of selector strings (flatten nested @media)
  if(chunk.type==='rule')return splitSel(chunk.prelude);
  if(chunk.type==='atrule'){
    if(/^@(font-face|keyframes|-webkit-keyframes|property)/.test(chunk.prelude))return [];
    const inner=chunk.text.slice(chunk.text.indexOf('{')+1,chunk.text.lastIndexOf('}'));
    return parse(inner).flatMap(selectorsOf);
  }return [];
}
function splitSel(s){const out=[];let d=0,cur='';for(const c of s){if(c==='('||c==='[')d++;if(c===')'||c===']')d--;if(c===','&&d===0){out.push(cur);cur=''}else cur+=c}out.push(cur);return out.map(x=>x.trim()).filter(Boolean)}
const classesIn=sel=>[...sel.replace(/\[[^\]]*\]/g,'').matchAll(/\.([A-Za-z_][\w-]*)/g)].map(m=>m[1]);
function tokenSet(buildDir,tool){
  const html=fs.readFileSync(`${buildDir}/tools/${tool}/index.html`,'utf8');
  const srcs=[...html.matchAll(/<script src="([^"?]+)/g)].map(m=>m[1]);
  const set=new Set();
  const addAttr=t=>{for(const m of t.matchAll(/class=\\?"([^"\\]*)/g))m[1].split(/\s+/).forEach(x=>x&&set.add(x));for(const m of t.matchAll(/class=\\?'([^'\\]*)/g))m[1].split(/\s+/).forEach(x=>x&&set.add(x));};
  addAttr(html);
  for(const s of srcs){let js='';try{js=fs.readFileSync(buildDir+s,'utf8')}catch{continue}
    addAttr(js);
    for(const m of js.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)){const str=m[1]??m[2]??m[3];if(str.length>400)continue;(str.match(/[A-Za-z_][\w-]*/g)||[]).forEach(x=>set.add(x));}}
  set.__p=new Set();for(const s of srcs){let js='';try{js=fs.readFileSync(buildDir+s,'utf8')}catch{continue}
    for(const m of js.matchAll(/['"`]([\w -]*[-_])['"]\s*\+/g))m[1].split(/\s+/).forEach(x=>/[-_]$/.test(x)&&set.__p.add(x));
    for(const m of js.matchAll(/`([\w -]*[-_])\$\{/g))m[1].split(/\s+/).forEach(x=>/[-_]$/.test(x)&&set.__p.add(x));}
  return set;
}
const has=(set,c,prefixes)=>set.has(c)||prefixes.some(p=>c.startsWith(p)&&c.length>p.length&&set.has(c.slice(p.length)));
function prefixesOf(set){return [...(set.__p||[])]}

const sheetFiles = fs.readdirSync(cssDir).filter((f) => /^tools(-[a-z0-9-]+)?\.css$/.test(f));
const sheet = {};
for (const f of sheetFiles) {
  const chunks = parse(fs.readFileSync(path.join(cssDir, f), 'utf8'));
  const classes = new Set(), selectors = new Set();
  for (const c of chunks) for (const s of selectorsOf(c)) { selectors.add(s.replace(/\s+/g, ' ')); classesIn(s).forEach((x) => classes.add(x)); }
  sheet['/assets/css/' + f] = { classes, selectors, chunks };
}
const allStyled = new Set(); Object.values(sheet).forEach((s) => s.classes.forEach((c) => allStyled.add(c)));
const siteCss = path.join(cssDir, 'site.css');
const siteClasses = new Set(); for (const m of fs.readFileSync(siteCss, 'utf8').matchAll(/\.([A-Za-z_][\w-]*)/g)) siteClasses.add(m[1]);

let bad = 0;
const slugs = fs.readdirSync(path.join(built, 'tools'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
for (const slug of slugs) {
  const html = fs.readFileSync(path.join(built, 'tools', slug, 'index.html'), 'utf8');
  const loaded = [...html.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map((m) => m[1]).filter((h) => sheet[h]);
  const toks = tokenSet(built, slug);
  const prefixes = [...toks.__p];
  const have = new Set(); loaded.forEach((h) => sheet[h].classes.forEach((c) => have.add(c)));
  const missing = [...allStyled].filter((c) => has(toks, c, prefixes) && !have.has(c) && !siteClasses.has(c));
  const unused = loaded.filter((h) => h !== '/assets/css/tools.css' && ![...sheet[h].classes].some((c) => has(toks, c, prefixes)));
  if (!loaded.includes('/assets/css/tools.css')) { console.log('MISMATCH ' + slug + ': does not load tools.css'); bad++; }
  if (missing.length) { bad++; console.log('MISMATCH ' + slug + ': used but styled only in a sheet it does not load: ' + missing.join(', ')); }
  if (unused.length) console.log('UNUSED   ' + slug + ': loads ' + unused.join(', ') + ' without using any of its classes');
  console.log('ok       ' + slug.padEnd(38) + loaded.map((h) => path.basename(h)).join(' '));
}
if (originalFile) {
  const orig = parse(fs.readFileSync(originalFile, 'utf8'));
  const now = new Set(); Object.values(sheet).forEach((s) => s.selectors.forEach((x) => now.add(x)));
  let lost = 0;
  for (const c of orig) for (const s of selectorsOf(c)) if (!now.has(s.replace(/\s+/g, ' '))) { lost++; console.log('LOST SELECTOR ' + s.slice(0, 100)); }
  console.log('original selectors missing from the new sheets: ' + lost);
  bad += lost;
}
console.log(bad ? '\n' + bad + ' problem(s).' : '\nNo mismatches.');
process.exit(bad ? 1 : 0);
