const test = require('node:test');
const assert = require('node:assert/strict');
const assets = require('../assets/js/tools/assets-csv.js');

test('flags files above the user-defined MiB limit, not equal to it', () => {
  const result = assets.checkSizes([{ name: 'exact.jpg', size: 1048576 }, { name: 'big.jpg', webkitRelativePath: 'folder/big.jpg', size: 1048577 }], '1');
  assert.equal(result.checked, 2);
  assert.deepEqual(result.oversized, [{ path: 'folder/big.jpg', size: 1048577 }]);
});

test('does not impose a default threshold and rejects invalid sizes', () => {
  assert.deepEqual(assets.checkSizes([{ name: 'large', size: 999999999 }], '').oversized, []);
  assert.throws(() => assets.checkSizes([], '-1'), /positive/);
  assert.throws(() => assets.checkSizes([{ name: 'bad', size: NaN }], '1'), /invalid size/);
});
