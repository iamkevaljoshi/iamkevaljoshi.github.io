// Checks the curated cluster map in _data/clusters.yml (no Jekyll needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseYaml, ROOT } from '../scripts/lib.mjs';

// parseYaml only reads a top-level map, so nest the top-level list under a key.
const raw = fs.readFileSync(`${ROOT}/_data/clusters.yml`, 'utf8');
const clusters = parseYaml('c:\n' + raw.split('\n').map((l) => (l ? '  ' + l : l)).join('\n')).c;
const tools = new Set(fs.readdirSync(`${ROOT}/_tools`).filter((f) => f.endsWith('.html')).map((f) => f.replace(/\.html$/, '')));
const posts = new Map(fs.readdirSync(`${ROOT}/_posts`).filter((f) => /^\d{4}-\d\d-\d\d-.+\.md$/.test(f)).map((f) => [f.slice(11).replace(/\.md$/, ''), f.slice(0, 10)]));
const lessons = new Set();
for (const t of fs.readdirSync(`${ROOT}/_learn`)) {
  for (const f of fs.readdirSync(`${ROOT}/_learn/${t}`)) if (f.endsWith('.md')) lessons.add(`${t}/${f.replace(/\.md$/, '')}`);
}

test('clusters.yml is a list with unique ids', () => {
  assert.ok(Array.isArray(clusters) && clusters.length > 0);
  const ids = clusters.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate cluster id');
  for (const c of clusters) assert.ok(c.id && c.name, `cluster needs id and name: ${JSON.stringify(c.id)}`);
});

test('every reference exists and none repeats within a cluster', () => {
  for (const c of clusters) {
    for (const [key, known] of [['tools', tools], ['posts', posts], ['lessons', lessons]]) {
      const list = c[key] || [];
      assert.ok(Array.isArray(list), `${c.id}.${key} must be a list`);
      assert.equal(new Set(list).size, list.length, `${c.id}.${key} has a duplicate`);
      for (const x of list) assert.ok(known.has(x), `${c.id}.${key}: unknown "${x}"`);
    }
  }
});

test('every tool is in at least one cluster; coverage report', () => {
  const used = { tools: new Set(), posts: new Set(), lessons: new Set() };
  for (const c of clusters) for (const k of Object.keys(used)) for (const x of c[k] || []) used[k].add(x);
  const missing = [...tools].filter((t) => !used.tools.has(t));
  assert.deepEqual(missing, [], `tools in no cluster: ${missing.join(', ')}`);
  const today = new Date().toISOString().slice(0, 10);
  const published = [...posts].filter(([, d]) => d <= today).map(([s]) => s);
  const unlinkedPosts = published.filter((s) => !used.posts.has(s));
  console.log(`clusters=${clusters.length} tools=${used.tools.size}/${tools.size} posts=${used.posts.size}/${posts.size} (unclustered published: ${unlinkedPosts.length}) lessons=${used.lessons.size}/${lessons.size}`);
  if (unlinkedPosts.length) console.log('unclustered published posts:', unlinkedPosts.join(', '));
});
