const test = require('node:test');
const assert = require('node:assert/strict');
const dm = require('../assets/js/tools/dynamic-media-url.js');

test('builds Classic parameters and distinct responsive candidates', () => {
  const result = dm.build({ mode: 'classic', url: 'https://example.scene7.com/is/image/demo/asset', width: '800', quality: '80', format: 'jpeg', widths: '640, 320' });
  assert.equal(result.url, 'https://example.scene7.com/is/image/demo/asset?wid=800&qlt=80&fmt=jpeg');
  assert.equal(result.srcset, 'https://example.scene7.com/is/image/demo/asset?wid=320&qlt=80&fmt=jpeg 320w,\nhttps://example.scene7.com/is/image/demo/asset?wid=640&qlt=80&fmt=jpeg 640w');
});

test('builds OpenAPI preset and crop parameters', () => {
  const result = dm.build({ mode: 'openapi', url: 'https://delivery.example.com/adobe/assets/urn:aaid:aem:123/as/image.jpg', width: '400', preset: 'thumbnail', crop: 'landscape' });
  assert.match(result.url, /\?preset=thumbnail&smartcrop=landscape&width=400$/);
});

test('rejects unsafe URLs and contradictory srcset options', () => {
  const base = { mode: 'classic', url: 'https://example.scene7.com/is/image/demo/asset' };
  assert.throws(() => dm.build({ ...base, url: 'http://example.com/is/image/a/b' }), /HTTPS/);
  assert.throws(() => dm.build({ ...base, url: base.url + '?signature=x' }), /without query/);
  assert.throws(() => dm.build({ ...base, widths: '320,320' }), /unique/);
  assert.throws(() => dm.build({ ...base, widths: '320,640', height: '100' }), /Remove height/);
  assert.throws(() => dm.build({ ...base, widths: '320,640', preset: 'thumb' }), /Remove the preset/);
});

test('allows spaces in preset names and encodes them', () => {
  const c = dm.build({ mode: 'classic', url: 'https://example.scene7.com/is/image/demo/asset', preset: 'My Preset' });
  assert.equal(c.url, 'https://example.scene7.com/is/image/demo/asset?$My%20Preset$');
  const o = dm.build({ mode: 'openapi', url: 'https://delivery.example.com/adobe/assets/urn:aaid:aem:123/as/image.jpg', preset: 'My Preset' });
  assert.match(o.url, /\?preset=My%20Preset$/);
  assert.throws(() => dm.build({ mode: 'classic', url: 'https://example.scene7.com/is/image/demo/asset', preset: 'a$b' }), /preset name/);
});

test('adds OpenAPI max-quality and auto-format only for OpenAPI', () => {
  const url = 'https://delivery.example.com/adobe/assets/urn:aaid:aem:123/as/image.jpg';
  const o = dm.build({ mode: 'openapi', url, width: '400', maxQuality: '70', autoFormat: 'false' });
  assert.match(o.url, /\?width=400&max-quality=70&auto-format=false$/);
  assert.throws(() => dm.build({ mode: 'classic', url: 'https://example.scene7.com/is/image/demo/asset', maxQuality: '70' }), /OpenAPI options/);
  assert.throws(() => dm.build({ mode: 'openapi', url, maxQuality: '101' }), /Max quality/);
  assert.throws(() => dm.build({ mode: 'openapi', url, autoFormat: 'true' }), /Auto-format/);
});
