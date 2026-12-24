const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../assets/js/tools/redirect-map.js');

const cases = [
  ['tab', '/a\t/b', ['/a', '/b']],
  ['arrow', '/a -> /b', ['/a', '/b']],
  ['fat arrow with status', '/a => /b 302', ['/a', '/b', '302']],
  ['quoted cell with a comma', '"/a, x",/b,302', ['/a, x', '/b', '302']],
  ['plain csv', '/a,/b', ['/a', '/b']],
  ['whitespace', '/a /b', ['/a', '/b']],
  ['comma inside a url stays', '/search?tags=a,b /new', ['/search?tags=a,b', '/new']],
  ['comma with spaces', '/a , /b', ['/a', '/b']],
];
for (const [name, line, want] of cases) test('splitLine: ' + name, () => assert.deepEqual(R.splitLine(line), want));

test('header row is skipped, status defaults, status column is honoured', () => {
  const p = R.parse('source,target,status\n/a,/b,302\n/c,/d\n', { status: 308 });
  assert.equal(p.rows.length, 2);
  assert.equal(p.rows[0].status, '302');
  assert.equal(p.rows[1].status, '308');
});

test('a row with one cell is an error, not a crash', () => {
  const p = R.parse('/only-one\n');
  assert.equal(p.rows.length, 0);
  assert.equal(p.issues[0].level, 'error');
});

test('duplicates, self redirects, chains and loops are reported', () => {
  const b = R.build('/a,/b\n/b,/c\n/x,/x\n/l1,/l2\n/l2,/l1\n/a,/dup\n', { flatten: true });
  const t = b.issues.map((i) => i.text).join('\n');
  assert.match(t, /Duplicate source: \/a/);
  assert.match(t, /Redirects to itself: \/x/);
  assert.match(t, /Chain of 2 redirects: \/a/);
  assert.match(t, /Redirect loop starting at \/l1/);
  assert.equal(b.loops, 2);
  assert.match(b.apache, /RewriteRule \^\/a\/\?\$ \/c \[R=301,L,NE\]/);
  assert.doesNotMatch(b.apache, /l1|l2/);
});

test('apache substitution escapes backslash, dollar and percent, and quotes whitespace', () => {
  assert.equal(R.substitution('/x$1?a=%{HTTP_HOST}'), '/x\\$1?a=\\%{HTTP_HOST}');
  assert.equal(R.substitution('/a b'), '"/a b"');
  assert.equal(R.substitution('/a\\b'), '/a\\\\b');
  // a bare %N would be read as a RewriteCond back-reference, so an encoded space is escaped too
  assert.equal(R.substitution('/plain/path?x=1%20y'), '/plain/path?x=1\\%20y');
  assert.equal(R.substitution('/plain/path?x=1'), '/plain/path?x=1');
});

test('a destination with a double quote is quoted and escaped', () => {
  const b = R.build('/a,/b"c\n');
  assert.match(b.apache, /RewriteRule \^\/a\/\?\$ "\/b\\"c" \[R=301/);
});

test('a query-string source gets a RewriteCond', () => {
  const b = R.build('/p?id=1,/new\n');
  assert.match(b.apache, /RewriteCond %\{QUERY_STRING\} \^id=1\$/);
});
