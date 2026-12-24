(function (root) {
  'use strict';
  function number(value, name, max) {
    if (value === '' || value == null) return null;
    if (!/^\d+$/.test(String(value)) || Number(value) < 1 || Number(value) > max) throw new Error(name + ' must be a whole number between 1 and ' + max + '.');
    return Number(value);
  }
  function build(options) {
    if (options.mode !== 'classic' && options.mode !== 'openapi') throw new Error('Choose a supported delivery type.');
    var url;
    try { url = new URL(options.url); } catch (e) { throw new Error('Enter a complete HTTPS image delivery URL.'); }
    if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw new Error('Use an HTTPS URL without credentials or a fragment.');
    if (options.mode === 'classic' && !/^\/is\/image\/[^/]+\/.+/.test(url.pathname)) throw new Error('A Classic URL must contain /is/image/<company>/<asset>.');
    if (options.mode === 'openapi' && !/^\/adobe\/assets\/[^/]+\/as\/[^/]+/.test(url.pathname)) throw new Error('An OpenAPI URL must contain /adobe/assets/<assetId>/as/<filename>.');
    if (url.search) throw new Error('Paste a base URL without query parameters. Existing modifiers or signatures cannot be safely merged.');
    var w = number(options.width, 'Width', 100000), ht = number(options.height, 'Height', 100000), q = number(options.quality, 'Quality', 100);
    var preset = (options.preset || '').trim(), crop = (options.crop || '').trim();
    if (preset && !/^[A-Za-z0-9_. -]+$/.test(preset)) throw new Error('Use only letters, numbers, spaces, underscores, dots or hyphens in the preset name.');
    var maxQ = number(options.maxQuality, 'Max quality', 100), autoFormatOff = options.autoFormat === 'false';
    if (options.autoFormat && options.autoFormat !== 'false') throw new Error('Auto-format can only be left unchanged or set to false.');
    if (options.mode === 'classic' && (maxQ || autoFormatOff)) throw new Error('Max quality and auto-format are OpenAPI options. Classic uses qlt and fmt.');
    if (crop && !/^[A-Za-z0-9_.-]+$/.test(crop)) throw new Error('Use only letters, numbers, underscores, dots or hyphens in the Smart Crop name.');
    if (crop && options.mode === 'classic') throw new Error('The Smart Crop profile field supports OpenAPI only. Use the already-cropped Classic asset URL instead.');
    if (options.format && (options.mode !== 'classic' || !['jpeg', 'png', 'webp'].includes(options.format))) throw new Error('Choose a supported Classic format or leave format unchanged for OpenAPI.');
    var widths = [];
    if ((options.widths || '').trim()) {
      widths = options.widths.split(',').map(function (v) { return number(v.trim(), 'Each srcset width', 100000); });
      if (widths.some(function (v) { return v === null; })) throw new Error('Remove empty srcset widths.');
      if (new Set(widths).size !== widths.length) throw new Error('Each srcset width must be unique.');
      if (widths.length > 20) throw new Error('Use at most 20 srcset widths.');
      widths.sort(function (a, b) { return a - b; });
      if (ht) throw new Error('Remove height when building a width-based srcset; fixed height can change the aspect ratio between candidates.');
      if (preset) throw new Error('Remove the preset when building srcset; preset sizing may override requested widths.');
    }
    function render(width) {
      var u = new URL(url.href), params = [];
      if (options.mode === 'classic' && preset) params.push('$' + encodeURIComponent(preset) + '$');
      if (options.mode === 'openapi' && preset) params.push('preset=' + encodeURIComponent(preset));
      if (crop) params.push('smartcrop=' + encodeURIComponent(crop));
      if (width) params.push((options.mode === 'classic' ? 'wid' : 'width') + '=' + width);
      if (ht) params.push((options.mode === 'classic' ? 'hei' : 'height') + '=' + ht);
      if (q) params.push((options.mode === 'classic' ? 'qlt' : 'quality') + '=' + q);
      if (maxQ) params.push('max-quality=' + maxQ);
      if (autoFormatOff) params.push('auto-format=false');
      if (options.format) params.push('fmt=' + encodeURIComponent(options.format));
      return u.href + (params.length ? '?' + params.join('&') : '');
    }
    return { url: render(w), srcset: widths.map(function (width) { return render(width) + ' ' + width + 'w'; }).join(',\n') };
  }
  var api = { build: build };
  root.KJDynamicMedia = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
