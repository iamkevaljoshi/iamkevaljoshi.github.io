#!/usr/bin/env node
/**
 * og-images.mjs: render a 1200x630 share image (PNG) for every post.
 *
 * Usage:
 *   node scripts/og-images.mjs                      render missing images only
 *   node scripts/og-images.mjs --force              re-render all
 *   node scripts/og-images.mjs --set-front-matter   also add `image:` to posts that lack it
 *
 * Output: assets/img/og/<post-slug>.png (slug = filename without date and extension).
 * Design follows tools/og.html: navy background, amber rings, the logo mark, Bricolage Grotesque
 * (title) and JetBrains Mono (category label) from assets/fonts. Text is the category label from
 * _topics plus the post title; the title font shrinks until it fits in at most four lines.
 *
 * Renderer: python3 with Pillow and fontTools+brotli (the woff2 files are converted to TTF in a
 * scratch folder under the OS temp dir). Headless Chrome was tried first but would not write
 * screenshots reliably on the build machine, and Pillow is deterministic and fast. Images are
 * drawn at 2x and downscaled, then quantised to a 64-colour palette to stay small (about 30 KB).
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const force = args.includes('--force');
const setFm = args.includes('--set-front-matter');
const outDir = join(root, 'assets/img/og');
mkdirSync(outDir, { recursive: true });

const unq = (v) => {
  v = v.trim();
  if (v.startsWith('"')) return JSON.parse(v);
  if (v.startsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
  return v;
};
const field = (fm, k) => { const m = fm.match(new RegExp(`^${k}:\\s*(.*)$`, 'm')); return m ? unq(m[1]) : ''; };

const topics = {};
for (const f of readdirSync(join(root, '_topics'))) {
  const t = readFileSync(join(root, '_topics', f), 'utf8');
  topics[f.replace(/\.md$/, '')] = field(t.match(/^---\n([\s\S]*?)\n---/)[1], 'title');
}

const jobs = [];
const posts = readdirSync(join(root, '_posts')).filter((f) => f.endsWith('.md')).sort();
for (const f of posts) {
  const src = readFileSync(join(root, '_posts', f), 'utf8');
  const fm = src.match(/^---\n([\s\S]*?)\n---/)[1];
  const slug = f.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.md$/, '');
  const png = join(outDir, `${slug}.png`);
  if (!existsSync(png) || force) {
    jobs.push({ out: png, title: field(fm, 'title'), cat: topics[field(fm, 'category')] || 'Article' });
  }
  if (setFm && !/^image:/m.test(fm)) {
    writeFileSync(join(root, '_posts', f), src.replace(/^(category:.*)$/m, `$1\nimage: /assets/img/og/${slug}.png`));
  }
}

const PY = String.raw`
import sys, json
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
fonts_dir, scratch = sys.argv[1], sys.argv[2]
jobs = json.load(sys.stdin)
for n in ('BricolageGrotesque', 'JetBrainsMono'):
    t = TTFont(fonts_dir + '/' + n + '-latin.woff2'); t.flavor = None; t.save(scratch + '/' + n + '.ttf')
S = 2
W, H = 1200 * S, 630 * S
def title_font(size):
    f = ImageFont.truetype(scratch + '/BricolageGrotesque.ttf', size * S)
    f.set_variation_by_axes([96, 800])
    return f
def mono(size):
    f = ImageFont.truetype(scratch + '/JetBrainsMono.ttf', size * S)
    f.set_variation_by_axes([500]); return f
def sans(size, w):
    f = ImageFont.truetype(scratch + '/BricolageGrotesque.ttf', size * S)
    f.set_variation_by_axes([36, w]); return f
def wrap(text, font, maxw):
    lines, cur = [], ''
    for word in text.split():
        t = (cur + ' ' + word).strip()
        if font.getlength(t) <= maxw or not cur: cur = t
        else: lines.append(cur); cur = word
    lines.append(cur); return lines
def logo(d, x, y, size):
    k = size / 48.0
    P = lambda a, b: (x + a * k, y + b * k)
    d.rounded_rectangle([x, y, x + size, y + size], radius=11 * k, fill='#17203A')
    # glyph group: translate(5.5) scale(.77)
    G = lambda a, b: P(5.5 + a * .77, 5.5 + b * .77)
    w = int(4.4 * .77 * k)
    for pts in ([(11, 8.5), (11, 39.5)], [(11, 24.5), (26.5, 8.5)], [(11, 24.5), (26, 38.5)]):
        a, b = G(*pts[0]), G(*pts[1]); d.line([a, b], fill='#F3F4F8', width=w)
        for c in (a, b): d.ellipse([c[0] - w / 2, c[1] - w / 2, c[0] + w / 2, c[1] + w / 2], fill='#F3F4F8')
    d.line([G(37.5, 8.5), G(37.5, 28)], fill='#F3F4F8', width=w)
    cx, cy = G(26, 28); r = 10.5 * .77 * k
    d.arc([cx - r, cy - r, cx + r, cy + r], 0, 90, fill='#F3F4F8', width=w)
    c = G(37.5, 28)
    d.ellipse([c[0] - w / 2, c[1] - w / 2, c[0] + w / 2, c[1] + w / 2], fill='#F3F4F8')
    for (a, b, rr, col) in ((11, 24.5, 4.6, '#5CC6C9'), (26, 38.5, 5, '#F4B63F')):
        c = G(a, b); r = rr * .77 * k
        d.ellipse([c[0] - r - 2, c[1] - r - 2, c[0] + r + 2, c[1] + r + 2], fill='#17203A')
        d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=col)
for j in jobs:
    img = Image.new('RGBA', (W, H), '#10182B')
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
    for (r_, cx, cy, al) in ((310, 1200 + 140 - 310 + 0, 630 + 220 - 310 + 0, 128), (310, 1200 + 40 - 310, 630 + 320 - 310, 51)):
        # ring box: right/bottom offsets as in tools/og.html (620px diameter)
        x0, y0 = (1200 + 140 - 620, 630 + 220 - 620) if al == 128 else (1200 + 40 - 620, 630 + 320 - 620)
        od.ellipse([x0 * S, y0 * S, (x0 + 620) * S, (y0 + 620) * S], outline=(244, 182, 63, al), width=3 * S)
    img = Image.alpha_composite(img, ov)
    d = ImageDraw.Draw(img)
    logo(d, 80 * S, 64 * S, 64 * S)
    d.text((164 * S, 96 * S), j['cat'].upper(), font=mono(24), fill='#5CC6C9', anchor='lm')
    # letter-spacing for the label is skipped (Pillow has none); size keeps it close
    maxw = 1000 * S
    for size in (88, 80, 72, 66, 60, 56, 52, 48, 44):
        f = title_font(size); lines = wrap(j['title'], f, maxw)
        if len(lines) <= (3 if size >= 66 else 4): break
    y = 150 * S
    for ln in lines:
        d.text((80 * S, y), ln, font=f, fill='#E8EBF3'); y += int(size * 1.08 * S)
    fy = (630 - 64) * S
    x = 80 * S
    for txt, bold in (('Keval Joshi', True), ('Solutions Architect', False), ('iamkevaljoshi.github.io', False)):
        ft = sans(26, 700 if bold else 400)
        d.text((x, fy), txt, font=ft, fill='#E8EBF3' if bold else '#9BA4BE', anchor='ls')
        x += int(ft.getlength(txt)) + 36 * S
    out = img.convert('RGB').resize((1200, 630), Image.LANCZOS)
    out.quantize(64, dither=Image.FLOYDSTEINBERG).save(j['out'], optimize=True)
    print('rendered', j['out'], flush=True)
`;

if (jobs.length) {
  const scratch = mkdtempSync(join(tmpdir(), 'og-'));
  execFileSync('python3', ['-I', '-c', PY, join(root, 'assets/fonts'), scratch], {
    input: JSON.stringify(jobs), stdio: ['pipe', 'inherit', 'inherit'],
  });
}
console.log(`${jobs.length} rendered, ${posts.length - jobs.length} skipped (exist)`);
