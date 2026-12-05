/* JSON-LD examples, focused checks and safe static HTML/HTL output. No network or DOM. */
(function (root) {
  'use strict';

  var examples = {
    Article: { '@context': 'https://schema.org', '@type': 'Article', headline: 'Example article title', datePublished: '2026-01-15', dateModified: '2026-01-15', author: { '@type': 'Person', name: 'Example Author', url: 'https://example.com/author/' }, image: 'https://example.com/article.jpg', url: 'https://example.com/article/' },
    FAQPage: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: 'Example question?', acceptedAnswer: { '@type': 'Answer', text: 'Example answer.' } }] },
    Product: { '@context': 'https://schema.org', '@type': 'Product', name: 'Example product', description: 'Example product description.', image: 'https://example.com/product.jpg', offers: { '@type': 'Offer', url: 'https://example.com/product/', price: '29.00', priceCurrency: 'USD', availability: 'https://schema.org/InStock' } },
    Organization: { '@context': 'https://schema.org', '@type': 'Organization', name: 'Example Organization', url: 'https://example.com/', logo: 'https://example.com/logo.png' },
    Person: { '@context': 'https://schema.org', '@type': 'Person', name: 'Example Person', url: 'https://example.com/about/', jobTitle: 'Example role' },
    BreadcrumbList: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: 'https://example.com/' }, { '@type': 'ListItem', position: 2, name: 'Example section', item: 'https://example.com/section/' }] },
    Event: { '@context': 'https://schema.org', '@type': 'Event', name: 'Example event', startDate: '2027-06-15T10:00:00+05:30', location: { '@type': 'Place', name: 'Example venue', address: { '@type': 'PostalAddress', streetAddress: '1 Example Street', addressLocality: 'Mumbai', addressCountry: 'IN' } }, url: 'https://example.com/event/' }
  };
  var supported = Object.keys(examples);
  function example(type) {
    if (!Object.prototype.hasOwnProperty.call(examples, type)) throw new Error('Unsupported example type: ' + type);
    return JSON.stringify(examples[type], null, 2);
  }
  function list(v) { return Array.isArray(v) ? v : v == null ? [] : [v]; }
  function object(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function text(v) { return typeof v === 'string' && v.trim().length > 0; }
  function typeIs(v, type) {
    return object(v) && list(v['@type']).some(function (t) { return t === type || t === 'https://schema.org/' + type || t === 'http://schema.org/' + type; });
  }
  function url(v) {
    if (!text(v)) return false;
    try { var u = new URL(v); return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password; } catch (e) { return false; }
  }
  function date(v) {
    if (!text(v) || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(v)) return false;
    var d = v.slice(0, 10).split('-').map(Number);
    var check = new Date(Date.UTC(d[0], d[1] - 1, d[2]));
    return check.getUTCFullYear() === d[0] && check.getUTCMonth() === d[1] - 1 && check.getUTCDate() === d[2] && !isNaN(Date.parse(v));
  }
  function has(v) { return v !== undefined && v !== null && (!Array.isArray(v) || v.length > 0) && (typeof v !== 'string' || text(v)); }
  function validate(data) {
    var findings = [], nodes = [];
    function add(level, path, message) { findings.push({ level: level, text: path + ': ' + message }); }
    function requiredText(o, key, path) { if (!text(o[key])) add('error', path + '.' + key, 'Enter a non-empty text value.'); }
    function recommended(o, key, path) { if (!has(o[key])) add('warn', path + '.' + key, 'Consider adding this property when it applies.'); }
    function checkUrl(o, key, path) {
      if (o[key] !== undefined && !list(o[key]).every(url)) add('error', path + '.' + key, 'Use an absolute HTTP or HTTPS URL without credentials.');
    }
    function checkDate(o, key, path) {
      if (o[key] !== undefined && !date(o[key])) add('error', path + '.' + key, 'Use a valid ISO date or date-time.');
      else if (text(o[key]) && o[key].indexOf('T') > -1 && !/(?:Z|[+-]\d{2}:\d{2})$/.test(o[key])) add('warn', path + '.' + key, 'Include a time-zone offset if the time is known.');
    }
    function collect(value, path, inheritedContext) {
      if (Array.isArray(value)) { if (!value.length) add('error', path, 'The array is empty.'); value.forEach(function (v, i) { collect(v, path + '[' + i + ']', inheritedContext); }); return; }
      if (!object(value)) { add('error', path, 'Expected a JSON object or array of objects.'); return; }
      var context = value['@context'] !== undefined ? value['@context'] : inheritedContext;
      if (value['@type'] !== undefined) nodes.push({ value: value, path: path, context: context });
      if (value['@graph'] !== undefined) {
        if (!Array.isArray(value['@graph'])) add('error', path + '.@graph', 'Expected an array of objects.');
        else collect(value['@graph'], path + '.@graph', context);
      }
      if (value['@type'] === undefined && value['@graph'] === undefined) add('error', path, 'Add @type or an @graph array.');
    }
    collect(data, '$', undefined);
    nodes.forEach(function (entry) {
      var o = entry.value, p = entry.path, types = list(o['@type']);
      if (!has(entry.context)) add('warn', p + '.@context', 'Add a Schema.org context, for example https://schema.org.');
      else if (entry.context !== 'https://schema.org' && entry.context !== 'http://schema.org' && entry.context !== 'https://schema.org/' && entry.context !== 'http://schema.org/') add('warn', p + '.@context', 'Custom contexts are not resolved by this tool; verify the terms in an official validator.');
      if (!types.length || !types.every(text)) { add('error', p + '.@type', 'Use a non-empty type name or array of type names.'); return; }
      var known = supported.filter(function (t) { return typeIs(o, t); });
      if (!known.length) { add('warn', p + '.@type', 'This type is not checked by this tool. Use an official validator.'); return; }
      checkUrl(o, 'url', p);
      known.forEach(function (t) {
        if (t === 'Article') {
          if (!text(o.headline)) add('warn', p + '.headline', 'Add a headline when applicable.');
          ['author', 'datePublished', 'image'].forEach(function (k) { recommended(o, k, p); });
          ['datePublished', 'dateModified'].forEach(function (k) { checkDate(o, k, p); });
          if (has(o.author) && !list(o.author).every(function (a) { return object(a) && text(a.name) && (typeIs(a, 'Person') || typeIs(a, 'Organization')); })) add('warn', p + '.author', 'Use Person or Organization objects with names.');
          if (has(o.image) && !list(o.image).every(function (v) { return url(v) || (typeIs(v, 'ImageObject') && url(v.url)); })) add('warn', p + '.image', 'Use absolute image URLs or ImageObject objects with URLs.');
        } else if (t === 'FAQPage') {
          if (!list(o.mainEntity).length) add('error', p + '.mainEntity', 'Add at least one Question.');
          list(o.mainEntity).forEach(function (q, i) {
            var qp = p + '.mainEntity[' + i + ']';
            if (!typeIs(q, 'Question')) { add('error', qp, 'Use a Question object.'); return; }
            requiredText(q, 'name', qp);
            if (!typeIs(q.acceptedAnswer, 'Answer')) add('error', qp + '.acceptedAnswer', 'Use an Answer object.');
            else requiredText(q.acceptedAnswer, 'text', qp + '.acceptedAnswer');
          });
          add('info', p, 'Google FAQ rich results are restricted to eligible authoritative government and health sites; markup does not guarantee display.');
        } else if (t === 'Product') {
          requiredText(o, 'name', p);
          if (!has(o.offers) && !has(o.review) && !has(o.aggregateRating)) add('warn', p, 'Google product snippets require offers, review or aggregateRating; verify nested requirements separately.');
          if (o.offers !== undefined) list(o.offers).forEach(function (offer, i) {
            var op = p + '.offers[' + i + ']';
            if (!object(offer) || (!typeIs(offer, 'Offer') && !typeIs(offer, 'AggregateOffer'))) { add('error', op, 'Use an Offer or AggregateOffer object.'); return; }
            checkUrl(offer, 'url', op);
            if (offer.price !== undefined && !(typeof offer.price === 'number' && isFinite(offer.price) && offer.price >= 0) && !(text(offer.price) && /^\d+(?:\.\d+)?$/.test(offer.price))) add('error', op + '.price', 'Use a non-negative number or decimal string.');
            if (offer.priceCurrency !== undefined && !(text(offer.priceCurrency) && /^[A-Z]{3}$/.test(offer.priceCurrency))) add('error', op + '.priceCurrency', 'Use a three-letter uppercase currency code, for example USD.');
          });
          recommended(o, 'image', p);
        } else if (t === 'Organization' || t === 'Person') {
          requiredText(o, 'name', p); recommended(o, 'url', p);
        } else if (t === 'BreadcrumbList') {
          var items = list(o.itemListElement), positions = Object.create(null);
          if (items.length < 2) add('error', p + '.itemListElement', 'Add at least two ListItem objects.');
          items.forEach(function (item, i) {
            var ip = p + '.itemListElement[' + i + ']';
            if (!typeIs(item, 'ListItem')) { add('error', ip, 'Use a ListItem object.'); return; }
            requiredText(item, 'name', ip);
            if (!Number.isInteger(item.position) || item.position < 1) add('error', ip + '.position', 'Use a positive integer.');
            else if (positions[item.position]) add('error', ip + '.position', 'Each position must be unique.');
            else positions[item.position] = true;
            if (item.item !== undefined && !url(item.item) && !(object(item.item) && url(item.item['@id']))) add('error', ip + '.item', 'Use an absolute URL or an object with an absolute @id URL.');
            else if (i < items.length - 1 && item.item === undefined) add('error', ip + '.item', 'Add the URL for every item except the final breadcrumb.');
          });
        } else if (t === 'Event') {
          requiredText(o, 'name', p);
          if (!has(o.startDate)) add('error', p + '.startDate', 'Add the event start date.');
          checkDate(o, 'startDate', p); checkDate(o, 'endDate', p);
          if (!object(o.location)) add('error', p + '.location', 'Add a Place or VirtualLocation object.');
          else if (typeIs(o.location, 'Place')) {
            requiredText(o.location, 'name', p + '.location');
            if (!has(o.location.address)) add('error', p + '.location.address', 'Add the venue address.');
          } else if (typeIs(o.location, 'VirtualLocation')) {
            if (!url(o.location.url)) add('error', p + '.location.url', 'Add an absolute event URL.');
          } else add('error', p + '.location.@type', 'Use Place or VirtualLocation.');
        }
      });
    });
    if (!nodes.length && !findings.some(function (f) { return f.level === 'error'; })) add('error', '$', 'No typed objects were found.');
    return findings;
  }
  function parse(input) {
    var raw = String(input == null ? '' : input).trim();
    if (!raw) return { error: 'Paste JSON-LD or load an example first.' };
    if (raw.length > 500000) return { error: 'Input exceeds the 500,000 character limit.' };
    if (/^<script\b/i.test(raw)) {
      var match = /^<script\s+type\s*=\s*["']application\/ld\+json["']\s*>([\s\S]*)<\/script\s*>$/i.exec(raw);
      if (!match) return { error: 'Paste one complete script element with type="application/ld+json", or paste the JSON alone.' };
      raw = match[1];
    }
    try { return { data: JSON.parse(raw) }; } catch (e) { return { error: 'Invalid JSON: ' + e.message }; }
  }
  function script(data) {
    var json = JSON.stringify(data, null, 2).replace(/[<>&$\u2028\u2029]/g, function (c) {
      return '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0');
    });
    return '<script type="application/ld+json">\n' + json + '\n</script>';
  }
  var api = { example: example, parse: parse, validate: validate, script: script };
  root.KJJsonLd = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
