/* Guards for the limits added after the fuzz run (P2-03, P2-11): bad argument types and very large input
   must be refused or capped quickly instead of building huge arrays or regular expressions. */
const test = require('node:test');
const assert = require('node:assert/strict');

const MB = 'a'.repeat(1024 * 1024);

test('assets-csv parseCsv falls back to a comma when the separator is not one character', () => {
  const A = require('../assets/js/tools/assets-csv.js');
  const t = Date.now();
  const r = A.parseCsv('a,b\n1,2\n', MB);
  assert.deepEqual(r.rows.map((x) => x.cells), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(A.parseCsv('a;b\n', ';').rows[0].cells, ['a', 'b']);
  assert.ok(Date.now() - t < 2000);
});

test('block-builder zip refuses a string, an array and too many files, but writes a normal archive', () => {
  const B = require('../assets/js/tools/block-builder.js');
  assert.throws(() => B.zip(MB), TypeError);
  assert.throws(() => B.zip(['a']), TypeError);
  assert.throws(() => B.zip(null), TypeError);
  const many = {}; for (let i = 0; i < 2001; i++) many['f' + i] = 'x';
  assert.throws(() => B.zip(many), RangeError);
  const z = B.zip({ 'blocks/a/a.js': 'export default 1;', 'blocks/a/a.css': '.a{}' });
  assert.equal(z[0], 0x50);   // "PK"
  assert.equal(z[1], 0x4b);
});

test('osgi-config cliCommands ignores a non-object', () => {
  const O = require('../assets/js/tools/osgi-config.js');
  assert.equal(O.cliCommands(MB), '');
  assert.equal(O.cliCommands(null), '');
  assert.match(O.cliCommands({ API_KEY: { secret: true }, REGION: {} }), /--secret API_KEY[\s\S]*--variable REGION/);
});
