const test = require('node:test');
const assert = require('node:assert/strict');
const ld = require('../assets/js/tools/json-ld.js');

function errors(value) {
  return ld.validate(value).filter((finding) => finding.level === 'error');
}

test('all seven editable examples pass the supported checks', () => {
  for (const type of ['Article', 'FAQPage', 'Product', 'Organization', 'Person', 'BreadcrumbList', 'Event']) {
    const parsed = ld.parse(ld.example(type));
    assert.equal(parsed.error, undefined, type);
    assert.deepEqual(errors(parsed.data), [], type);
  }
});

test('rejects invalid JSON and malformed script wrappers', () => {
  assert.match(ld.parse('{"broken":}').error, /Invalid JSON/);
  assert.match(ld.parse('<script type="text/javascript">{}</script>').error, /script element/);
  assert.match(ld.parse('').error, /Paste/);
});

test('checks nested FAQ, product, breadcrumb and event errors', () => {
  const faq = JSON.parse(ld.example('FAQPage'));
  faq.mainEntity[0].acceptedAnswer.text = '';
  assert.ok(errors(faq).some((f) => f.text.includes('acceptedAnswer.text')));

  const product = JSON.parse(ld.example('Product'));
  product.offers.price = '-10';
  product.offers.priceCurrency = 'usd';
  assert.equal(errors(product).length, 2);

  const breadcrumbs = JSON.parse(ld.example('BreadcrumbList'));
  breadcrumbs.itemListElement[1].position = 1;
  assert.ok(errors(breadcrumbs).some((f) => f.text.includes('unique')));

  const event = JSON.parse(ld.example('Event'));
  event.startDate = '2027-02-29';
  event.location = { '@type': 'VirtualLocation', url: 'javascript:alert(1)' };
  assert.equal(errors(event).length, 2);
});

test('checks graph nodes and reports unsupported types rather than claiming validation', () => {
  const graph = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Person', name: '' },
    { '@type': 'UnknownThing', name: 'Example' }
  ] };
  const findings = ld.validate(graph);
  assert.ok(findings.some((f) => f.level === 'error' && f.text.includes('@graph[0].name')));
  assert.ok(findings.some((f) => f.level === 'warn' && f.text.includes('not checked')));
  assert.ok(!findings.some((f) => f.text.includes('@context')));
});

test('static HTML and HTL output keeps malicious text as JSON data', () => {
  const value = { '@context': 'https://schema.org', '@type': 'Person', name: '</script><script>alert(1)</script>${danger}&' };
  const snippet = ld.script(value);
  assert.equal((snippet.match(/<\/script>/gi) || []).length, 1);
  assert.ok(!snippet.includes('${'));
  const parsed = ld.parse(snippet);
  assert.deepEqual(parsed.data, value);
});
