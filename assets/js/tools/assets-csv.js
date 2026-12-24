/* AEM Assets bulk metadata CSV and file name checker: logic.
   Rules come from Adobe Experience League:
   - "Import and export asset metadata in bulk" (Assets as a Cloud Service): batch size default 50, max 100; field separator default ","; multi value delimiter default "|";
     asset path column name; custom namespaces must be registered first; default date format yyyy-MM-dd'T'HH:mm:ss.SSSXXX; export limit 1,048,575 assets.
   - "Import and export metadata" (AEM Assets tutorials): first row defines the schema, first column defaults to assetPath (absolute JCR path), header syntax
     `name {{Type}}` and `name {{Type : MULTI}}`, property names are case-sensitive, type names are not, any JCR property type, blank cells are not updated.
   - "Add your digital assets to Adobe Experience Manager": forbidden characters in asset names and folder names, and the 100 character Dynamic Media name limit.
   Everything is an approximation of the documented behaviour: confirm with a small test import before a large one. */
(function (root) {
  'use strict';

  var JCR_TYPES = ['string', 'binary', 'long', 'double', 'decimal', 'date', 'boolean', 'name', 'path', 'reference', 'weakreference', 'uri'];
  var TYPE_LABEL = { string: 'String', binary: 'Binary', long: 'Long', double: 'Double', decimal: 'Decimal', date: 'Date', boolean: 'Boolean', name: 'Name', path: 'Path', reference: 'Reference', weakreference: 'WeakReference', uri: 'URI' };
  var KNOWN_PROPS = ['dc:title', 'dc:description', 'dc:creator', 'dc:format', 'dc:subject', 'dc:rights', 'dc:language', 'dc:contributor', 'jcr:title', 'jcr:description', 'cq:tags',
    'xmp:CreateDate', 'xmp:ModifyDate', 'xmp:Rating', 'xmp:Label', 'xmp:CreatorTool', 'xmpRights:WebStatement', 'xmpRights:Marked', 'xmpRights:UsageTerms', 'xmpRights:Owner',
    'prism:expirationDate', 'dam:size', 'dam:MIMEtype', 'dam:assetState', 'tiff:ImageWidth', 'tiff:ImageLength', 'photoshop:Credit', 'photoshop:Headline', 'photoshop:City', 'photoshop:Country', 'photoshop:Source'];
  var KNOWN_MULTI = ['cq:tags', 'dc:subject'];
  var KNOWN_DATE = ['xmp:CreateDate', 'xmp:ModifyDate', 'prism:expirationDate'];
  var COMMON_PREFIXES = ['dc', 'jcr', 'cq', 'dam', 'xmp', 'xmpRights', 'xmpMM', 'tiff', 'exif', 'photoshop', 'prism', 'pdf', 'Iptc4xmpCore', 'Iptc4xmpExt', 'plus', 'xmpDM', 'aux', 'crs', 'lr', 'mix', 'nt', 'sling'];
  var lowerMap = {}; KNOWN_PROPS.forEach(function (p) { lowerMap[p.toLowerCase()] = p; });

  var RULES = [
    ['CSV-01', 'error', 'The file must parse with the field separator you set, with balanced quotes.', 'Import parameters: Field Separator'],
    ['CSV-02', 'error', 'The first row must contain the asset path column (default name assetPath).', 'Import parameters: Asset Path Column Name; CSV file format'],
    ['CSV-03', 'warn', 'The asset path column should be the first column.', 'CSV file format: the first column defaults to assetPath'],
    ['CSV-04', 'error', 'Column headers must look like name, name {{Type}} or name {{Type : MULTI}}.', 'CSV file format: single and multi value property format'],
    ['CSV-05', 'error', 'The type must be a JCR property type (String, Long, Double, Decimal, Date, Boolean, Name, Path, Reference, WeakReference, URI, Binary).', 'CSV file format: all valid JCR property types are supported'],
    ['CSV-06', 'error', 'Property names are case-sensitive; a known name with the wrong case will not match.', 'CSV file format: property name is case-sensitive'],
    ['CSV-07', 'info', 'Properties in a custom namespace need the namespace registered before import.', 'Import metadata: note on custom namespaces'],
    ['CSV-08', 'error', 'Column headers must be unique and not empty.', 'Checked here; a repeated column would overwrite itself'],
    ['CSV-09', 'error', 'Every row must have as many cells as the header.', 'Checked here; a shifted row writes values into the wrong properties'],
    ['CSV-10', 'error', 'The asset path must be an absolute JCR path (it should start with /content/dam/).', 'CSV file format: assetPath holds the absolute JCR path'],
    ['CSV-11', 'error', 'Asset and folder names must not contain forbidden characters.', 'Add assets: filename handling and forbidden characters'],
    ['CSV-12', 'info', 'Asset names over 100 characters are shortened when used in Dynamic Media.', 'Add assets: upload assets'],
    ['CSV-13', 'warn', 'The same asset path appears in more than one row.', 'Checked here; later rows overwrite earlier ones'],
    ['CSV-14', 'error', 'Cell values must match the column type (Long, Double, Decimal, Boolean, Date).', 'CSV file format: property types; date format'],
    ['CSV-15', 'info', 'A column with a custom DateFormat in its header is not validated.', 'Import metadata: date format depends on the column heading'],
    ['CSV-16', 'warn', 'The multi value delimiter appears in a single-value column, or a multi value column looks comma-separated.', 'Import parameters: Multi value Delimiter'],
    ['CSV-17', 'info', 'Blank cells are not imported, so they do not clear existing values.', 'CSV file format: missing values are not updated'],
    ['CSV-18', 'warn', 'Cells with leading or trailing spaces, control characters or zero-width characters.', 'Checked here; these are a common cause of values that look right but do not match'],
    ['CSV-19', 'error', 'Batch size must be a whole number from 1 to 100 (default 50).', 'Import parameters: Batch Size'],
    ['CSV-20', 'warn', 'The file has encoding problems: replacement characters or a byte order mark.', 'Adobe advises opening exported UTF-8 CSV files with the Excel importer'],
    ['CSV-21', 'warn', 'The asset path has no file extension.', 'Checked here; asset names normally end in an extension'],
    ['FN-01', 'error', 'Asset names must not contain * / : [ \\ ] | # % { } ? & or the sequence ;=', 'Add assets: invalid characters for asset name'],
    ['FN-02', 'error', 'Folder names must not contain * / : [ \\ ] | # % { } ? " . ^ ; + & or a tab.', 'Add assets: invalid characters for asset folder name'],
    ['FN-03', 'info', 'Names over 100 characters are shortened when used in Dynamic Media.', 'Add assets: upload assets'],
    ['FN-04', 'warn', 'Leading or trailing spaces, a trailing dot, or control characters.', 'Checked here; they cause sync and URL problems'],
    ['FN-05', 'warn', 'The file has no extension.', 'Checked here'],
    ['FN-06', 'info', 'Two names differ only by case or are identical.', 'Checked here; they collide on case-insensitive file systems and in some downstream systems']
  ];
  var RULE = {}; RULES.forEach(function (r) { RULE[r[0]] = { id: r[0], level: r[1], text: r[2], source: r[3] }; });

  /* ---------- CSV ---------- */
  /* Scans with indexOf and slices instead of one character at a time, so a 150,000 row file parses in well under a second. */
  function parseCsv(text, sep) {
    if (typeof sep !== 'string' || sep.length !== 1) sep = ',';   // the separator is one character; anything else would build a huge regex
    var esc = sep.replace(/[\\\]\[^-]/g, '\\$&'), re = new RegExp('[' + esc + '\\r\\n]', 'g');
    var rows = [], row = [], i = 0, n = text.length, line = 1, rowLine = 1, unbalanced = false, qLine = 0, m, field, end, j, k, buf;
    function pushRow() { rows.push({ cells: row, line: rowLine }); row = []; }
    function newlines(str) { if (str.indexOf('\n') < 0 && str.indexOf('\r') < 0) return 0; var x = str.match(/\r\n|\r|\n/g); return x ? x.length : 0; }
    while (i < n) {
      if (text.charAt(i) === '"') {
        if (!qLine || qLine < 0) qLine = line;
        var startLine = line; j = i + 1; buf = '';
        for (;;) {
          k = text.indexOf('"', j);
          if (k < 0) { buf += text.slice(j); unbalanced = true; qLine = startLine; j = n; break; }
          buf += text.slice(j, k);
          if (text.charAt(k + 1) === '"') { buf += '"'; j = k + 2; continue; }
          j = k + 1; break;
        }
        line += newlines(buf);
        re.lastIndex = j; m = re.exec(text); end = m ? m.index : n;
        field = buf + text.slice(j, end); i = end;
      } else {
        re.lastIndex = i; m = re.exec(text); end = m ? m.index : n;
        field = text.slice(i, end); i = end;
      }
      row.push(field);
      if (i >= n) break;
      if (text.charAt(i) === sep) { i++; if (i >= n) row.push(''); continue; }
      if (text.charAt(i) === '\r' && text.charAt(i + 1) === '\n') i++;
      i++; pushRow(); line++; rowLine = line;
    }
    if (row.length) pushRow();
    return { rows: rows, unbalanced: unbalanced, quoteLine: unbalanced ? qLine : 0 };
  }

  function parseHeader(raw) {
    var s = String(raw).replace(/^\uFEFF/, '').trim();
    var m = s.match(/^([\s\S]*?)\s*\{\{([\s\S]*)\}\}\s*$/);
    if (!m) {
      if (/\{\{|\}\}/.test(s)) return { name: s, type: 'string', typeGiven: true, multi: false, dateFormat: null, bad: true, raw: s };
      return { name: s, type: 'string', typeGiven: false, multi: false, dateFormat: null, bad: false, raw: s };
    }
    var inner = m[2].match(/^\s*([A-Za-z]*)\s*(?::\s*([\s\S]*))?$/), h = { name: m[1].trim(), type: 'string', typeGiven: true, multi: false, dateFormat: null, bad: false, raw: s };
    if (!inner) { h.bad = true; return h; }
    if (inner[1]) h.type = inner[1].toLowerCase(); else h.typeGiven = false;
    var rest = inner[2] || '', mm;
    while (rest.trim()) {
      var r = rest.trim();
      if ((mm = r.match(/^MULTI\b\s*(?::\s*([\s\S]*))?$/i))) { h.multi = true; rest = mm[1] || ''; }
      else if ((mm = r.match(/^DateFormat\s*:\s*([\s\S]+)$/i))) { h.dateFormat = mm[1].trim(); rest = ''; }
      else { h.bad = true; break; }
    }
    return h;
  }

  var RE_LONG = /^[+-]?\d+$/, RE_NUM = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
  var RE_DATE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\.(\d{3})(Z|[+-]\d{2}:\d{2})$/;
  var RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function dateProblem(v) {
    var m = v.match(RE_DATE);
    if (!m) return { level: 'warn', text: 'does not match the documented default format yyyy-MM-dd\'T\'HH:mm:ss.SSSXXX, for example 2026-03-26T11:26:00.000+05:30' };
    var y = +m[1], mo = +m[2], d = +m[3], hh = +m[4], mi = +m[5], ss = +m[6];
    var dim = [31, (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
    if (mo < 1 || mo > 12 || d < 1 || d > dim || hh > 23 || mi > 59 || ss > 59) return { level: 'error', text: 'is not a real date and time' };
    return null;
  }
  function valueProblem(type, v) {
    switch (type) {
      case 'long': return RE_LONG.test(v) ? null : { level: 'error', text: 'is not a whole number' };
      case 'double': case 'decimal': return RE_NUM.test(v) ? null : { level: 'error', text: 'is not a number' };
      case 'boolean': return /^(true|false)$/i.test(v) ? null : { level: 'error', text: 'is not true or false' };
      case 'date': return dateProblem(v);
      case 'path': return v.charAt(0) === '/' ? null : { level: 'warn', text: 'does not start with / (Path values are repository paths)' };
      case 'reference': case 'weakreference': return RE_UUID.test(v) ? null : { level: 'warn', text: 'does not look like a node UUID (Reference values are UUIDs)' };
      default: return null;
    }
  }

  var BAD_ASSET = /[*\/:\[\\\]|#%{}?&]/, BAD_ASSET_SEQ = ';=';
  var BAD_FOLDER = /[*\/:\[\\\]|#%{}?".^;+&\t]/;
  function assetNameProblems(name) {
    var out = [], bad = [];
    var re = /[*\/:\[\\\]|#%{}?&]/g, m;
    while ((m = re.exec(name))) if (bad.indexOf(m[0]) < 0) bad.push(m[0]);
    if (name.indexOf(BAD_ASSET_SEQ) > -1) bad.push(';=');
    if (bad.length) out.push({ rule: 'FN-01', msg: 'contains forbidden character(s): ' + bad.map(function (c) { return c === '\t' ? '(tab)' : c; }).join(' ') });
    return out;
  }
  function folderNameProblems(name) {
    var bad = [], re = /[*\/:\[\\\]|#%{}?".^;+&\t]/g, m;
    while ((m = re.exec(name))) if (bad.indexOf(m[0]) < 0) bad.push(m[0]);
    return bad.length ? [{ rule: 'FN-02', msg: 'folder name "' + name + '" contains forbidden character(s): ' + bad.map(function (c) { return c === '\t' ? '(tab)' : c; }).join(' ') }] : [];
  }

  /* ---------- finding collector ---------- */
  function Collector(maxExamples) {
    this.map = {}; this.order = []; this.max = maxExamples || 5;
  }
  Collector.prototype.add = function (rule, level, message, where) {
    var key = rule + '|' + message, f = this.map[key];
    if (!f) { f = this.map[key] = { rule: rule, level: level || RULE[rule].level, message: message, count: 0, examples: [] }; this.order.push(key); }
    f.count++;
    if (where && f.examples.length < this.max) f.examples.push(where);
  };
  Collector.prototype.list = function () {
    var rank = { error: 0, warn: 1, info: 2 }, self = this;
    return this.order.map(function (k) { return self.map[k]; }).sort(function (a, b) { return rank[a.level] - rank[b.level] || a.rule.localeCompare(b.rule); });
  };

  /* ---------- metadata CSV check ---------- */
  function wh(line, col, h, sample) { var o = { line: line, col: col + 1, name: h.name }; if (sample != null) o.sample = sample; return o; }
  function checkCsv(text, opts) {
    opts = opts || {};
    var sepRaw = opts.separator == null || opts.separator === '' ? ',' : String(opts.separator);
    if (sepRaw === '\\t' || /^tab$/i.test(sepRaw)) sepRaw = '\t';
    var multiDelim = opts.multiDelimiter == null || opts.multiDelimiter === '' ? '|' : String(opts.multiDelimiter);
    var pathCol = opts.pathColumn || 'assetPath';
    var bs = opts.batchSize == null || opts.batchSize === '' ? 50 : Number(opts.batchSize);
    var C = new Collector(5), summary = { rows: 0, columns: 0, batches: 0, blankRows: 0, truncated: false };
    var MAX_ROWS = 200000;
    text = String(text == null ? '' : text);

    if (!Number.isInteger(bs) || bs < 1 || bs > 100) C.add('CSV-19', 'error', 'Batch size ' + (opts.batchSize) + ' is not allowed. Use a whole number from 1 to 100 (default 50).');
    if (sepRaw.length !== 1 || sepRaw === '"' || sepRaw === '\n' || sepRaw === '\r') { C.add('CSV-01', 'error', 'The field separator must be a single character (you entered "' + sepRaw + '").'); return finish(); }
    if (multiDelim === sepRaw) C.add('CSV-16', 'error', 'The multi value delimiter and the field separator are both "' + sepRaw + '". Values cannot be told apart.');
    if (!text.trim()) { C.add('CSV-01', 'error', 'The file is empty.'); return finish(); }
    if (text.charCodeAt(0) === 0xFEFF) { C.add('CSV-20', 'warn', 'The file starts with a UTF-8 byte order mark (BOM).', { line: 1 }); text = text.slice(1); }
    var bad = text.indexOf('\uFFFD');
    if (bad > -1) C.add('CSV-20', 'error', 'The file contains replacement characters (U+FFFD): it was probably saved or read with the wrong encoding. Re-export as UTF-8.', { line: text.slice(0, bad).split(/\r\n|\r|\n/).length });

    var parsed = parseCsv(text, sepRaw), rows = parsed.rows;
    if (parsed.unbalanced) C.add('CSV-01', 'error', 'A quoted value that starts on line ' + parsed.quoteLine + ' never closes. Quotes are unbalanced, so the rest of the file is read as one cell.', { line: parsed.quoteLine });
    if (!rows.length) { C.add('CSV-01', 'error', 'No rows found.'); return finish(); }

    var head = rows[0], headers = head.cells.map(parseHeader);
    summary.columns = headers.length;
    var seen = {}, pathIdx = -1;
    headers.forEach(function (h, i) {
      var where = { line: head.line, col: i + 1, name: h.name };
      if (!h.name) { C.add('CSV-08', 'error', 'Column ' + (i + 1) + ' has an empty header.', where); return; }
      if (h.bad) C.add('CSV-04', 'error', 'Header "' + h.raw + '" is not valid. Use name {{Type}} or name {{Type : MULTI}}.', where);
      if (seen[h.name] != null) C.add('CSV-08', 'error', 'Column "' + h.name + '" appears more than once (columns ' + (seen[h.name] + 1) + ' and ' + (i + 1) + ').', where); else seen[h.name] = i;
      if (h.name === pathCol && !h.typeGiven) { pathIdx = pathIdx < 0 ? i : pathIdx; return; }
      if (h.typeGiven && JCR_TYPES.indexOf(h.type) < 0 && !h.bad) C.add('CSV-05', 'error', 'Unknown property type "' + h.type + '" in header "' + h.raw + '". Valid: ' + Object.keys(TYPE_LABEL).map(function (k) { return TYPE_LABEL[k]; }).join(', ') + '.', where);
      if (h.type === 'binary') C.add('CSV-05', 'warn', 'Column "' + h.name + '" is typed Binary. A CSV cell cannot carry a binary value.', where);
      var known = lowerMap[h.name.toLowerCase()];
      if (known && known !== h.name) C.add('CSV-06', 'error', 'Property "' + h.name + '" is not "' + known + '". Names are case-sensitive, so this column would not map to the standard property.', where);
      var prop = known || h.name;
      if (KNOWN_MULTI.indexOf(prop) > -1 && !h.multi && !h.bad) C.add('CSV-04', 'warn', '"' + prop + '" is normally multi-valued. Use "' + prop + ' {{String : MULTI}}".', where);
      if (KNOWN_DATE.indexOf(prop) > -1 && h.type !== 'date' && !h.bad) C.add('CSV-04', 'warn', '"' + prop + '" is normally a Date. Use "' + prop + ' {{Date}}".', where);
      if (h.name.indexOf(':') < 0) C.add('CSV-07', 'info', 'Property "' + h.name + '" has no namespace prefix. Metadata properties normally look like dc:title; check the name.', where);
      else {
        var pre = h.name.split(':')[0];
        if (COMMON_PREFIXES.indexOf(pre) < 0) C.add('CSV-07', 'info', 'Namespace "' + pre + '" is not one of the common ones. A custom namespace must be registered before you import into it.', where);
      }
      if (h.dateFormat) C.add('CSV-15', 'info', 'Column "' + h.name + '" uses a custom DateFormat (' + h.dateFormat + '). Its values are not validated here.', where);
    });
    if (pathIdx < 0) {
      var alt = headers.findIndex(function (h) { return h.name.toLowerCase() === pathCol.toLowerCase(); });
      if (alt > -1) C.add('CSV-02', 'error', 'The asset path column is "' + headers[alt].name + '", but the importer is set to "' + pathCol + '". Names are case-sensitive.', { line: head.line, col: alt + 1 });
      else C.add('CSV-02', 'error', 'No column named "' + pathCol + '" in the first row. The importer needs it to find each asset.', { line: head.line });
    } else if (pathIdx !== 0) C.add('CSV-03', 'warn', 'The asset path column "' + pathCol + '" is column ' + (pathIdx + 1) + '. Adobe documents it as the first column.', { line: head.line, col: pathIdx + 1 });

    var dupPath = {}, blankCells = {};
    var limit = Math.min(rows.length, MAX_ROWS + 1);
    if (rows.length > MAX_ROWS + 1) summary.truncated = true;
    for (var r = 1; r < limit; r++) {
      var row = rows[r], cells = row.cells;
      if (cells.length === 1 && !cells[0].trim()) { summary.blankRows++; continue; }
      summary.rows++;
      if (cells.length !== headers.length) C.add('CSV-09', 'error', 'Rows whose number of cells differs from the header (' + headers.length + ' columns).', { line: row.line, sample: 'has ' + cells.length + ' cell(s): ' + cells.slice(0, 2).join(sepRaw).slice(0, 40) });
      for (var c = 0; c < cells.length && c < headers.length; c++) {
        var h = headers[c], v = cells[c], t = v.trim();
        if (v !== t) C.add('CSV-18', 'warn', 'Cells with leading or trailing spaces.', wh(row.line, c, h, JSON.stringify(v.slice(0, 40))));
        if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u200B-\u200D\u2060\uFEFF]/.test(v)) C.add('CSV-18', 'warn', 'Cells with control or zero-width characters.', wh(row.line, c, h));
        if (c === pathIdx) {
          if (!t) { C.add('CSV-10', 'error', 'Rows with an empty asset path.', wh(row.line, c, h)); continue; }
          if (t.charAt(0) !== '/') C.add('CSV-10', 'error', 'Asset paths that are not absolute (they must start with /).', wh(row.line, c, h, t.slice(0, 60)));
          else if (t.indexOf('/content/dam/') !== 0 && t !== '/content/dam') C.add('CSV-10', 'warn', 'Asset paths outside /content/dam.', wh(row.line, c, h, t.slice(0, 60)));
          if (/\/$/.test(t)) C.add('CSV-10', 'error', 'Asset paths that end with a slash (that is a folder, not an asset).', wh(row.line, c, h, t.slice(0, 60)));
          var segs = t.split('/').filter(function (s, i) { return i > 0; });
          segs.forEach(function (s, i) {
            if (i === segs.length - 1) {
              assetNameProblems(s).forEach(function (p) { C.add('CSV-11', 'error', 'Asset name ' + p.msg, wh(row.line, c, h, s.slice(0, 60))); });
              if (s.length > 100) C.add('CSV-12', 'info', 'Asset names longer than 100 characters.', wh(row.line, c, h, s.slice(0, 40) + '...'));
              if (s && s.lastIndexOf('.') <= 0) C.add('CSV-21', 'warn', 'Asset paths with no file extension.', wh(row.line, c, h, s.slice(0, 60)));
            } else if (s) folderNameProblems(s).forEach(function (p) { if (!(s === 'content' || s === 'dam')) C.add('CSV-11', 'error', 'In the asset path, ' + p.msg, wh(row.line, c, h, t.slice(0, 60))); });
          });
          if (dupPath[t] != null) C.add('CSV-13', 'warn', 'Asset paths that repeat in more than one row.', wh(row.line, c, h, t.slice(0, 60) + ' (also line ' + dupPath[t] + ')')); else dupPath[t] = row.line;
          continue;
        }
        if (!t) { blankCells[h.name] = (blankCells[h.name] || 0) + 1; continue; }
        if (v.indexOf(multiDelim) > -1 && !h.multi && !h.bad) C.add('CSV-16', 'warn', 'The multi value delimiter "' + multiDelim + '" appears in a single-value column.', wh(row.line, c, h, v.slice(0, 40)));
        if (h.multi && multiDelim !== ',' && v.indexOf(multiDelim) < 0 && /,\s*\S/.test(v) && !(h.type === 'date')) C.add('CSV-16', 'warn', 'A multi value column that looks comma-separated, but the delimiter is "' + multiDelim + '".', wh(row.line, c, h, v.slice(0, 40)));
        var parts = h.multi ? v.split(multiDelim) : [v];
        if (h.multi && parts.some(function (p) { return !p.trim(); })) C.add('CSV-18', 'warn', 'Multi value cells with an empty item (a doubled or trailing delimiter).', wh(row.line, c, h));
        if (JCR_TYPES.indexOf(h.type) > -1 && !h.dateFormat) parts.forEach(function (p) {
          p = p.trim(); if (!p) return;
          var pr = valueProblem(h.type, p);
          if (pr) C.add('CSV-14', pr.level, 'Values in "' + h.name + '" (' + TYPE_LABEL[h.type] + ') that ' + pr.text + '.', wh(row.line, c, h, p.slice(0, 40)));
        });
      }
    }
    Object.keys(blankCells).forEach(function (name) { C.add('CSV-17', 'info', 'Column "' + name + '" has ' + blankCells[name] + ' blank cell(s). Blank cells are not imported, so they do not clear existing values.'); });
    if (summary.truncated) C.add('CSV-01', 'warn', 'The file has more than ' + MAX_ROWS.toLocaleString('en-US') + ' rows. Only the first ' + MAX_ROWS.toLocaleString('en-US') + ' were checked.');
    if (Number.isInteger(bs) && bs >= 1 && bs <= 100) summary.batches = Math.ceil(summary.rows / bs);
    return finish();

    function finish() {
      var list = C.list();
      return { summary: summary, findings: list, errors: list.filter(function (f) { return f.level === 'error'; }).length, warnings: list.filter(function (f) { return f.level === 'warn'; }).length, headers: typeof headers === 'undefined' ? [] : headers, settings: { separator: sepRaw, multiDelimiter: multiDelim, pathColumn: pathCol, batchSize: bs } };
    }
  }

  /* ---------- file names ---------- */
  function sanitizeName(name) {
    var ext = '', dot = name.lastIndexOf('.');
    if (dot > 0) { ext = name.slice(dot); name = name.slice(0, dot); }
    name = name.replace(/&/g, 'and').replace(/#/g, '').replace(/;=/g, '-').replace(/[*\/:\[\\\]|%{}?]/g, '-').replace(/\s+/g, '-').replace(/[\u0000-\u001F]/g, '').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '');
    ext = ext.replace(/[*\/:\[\\\]|#%{}?&;\s]/g, '');
    return (name || 'asset') + ext;
  }
  function sanitizeFolder(name) {
    return name.replace(/&/g, 'and').replace(/[*\/:\[\\\]|#%{}?".^;+\t\s]/g, '-').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '') || 'folder';
  }
  function checkNames(text, opts) {
    opts = opts || {};
    var base = String(opts.basePath || '').trim().replace(/\/+$/, '');
    var lines = String(text == null ? '' : text).split(/\r\n|\r|\n/), rows = [], seenLower = {}, seenExact = {}, C = new Collector(5);
    var MAX = 200000, truncated = lines.length > MAX;
    lines.slice(0, MAX).forEach(function (raw, idx) {
      var line = raw.replace(/\t$/, '');
      if (!line.trim()) return;
      var norm = line.replace(/\\/g, '/'), isFolder = /\/$/.test(norm);
      var parts = norm.replace(/^\/+/, '').split('/').filter(function (s, i, a) { return !(s === '' && i === a.length - 1); });
      var name = isFolder ? '' : parts[parts.length - 1], folders = isFolder ? parts : parts.slice(0, -1);
      var issues = [], where = { line: idx + 1, sample: line.slice(0, 60) };
      if (!isFolder) {
        assetNameProblems(name).forEach(function (p) { issues.push(p); C.add(p.rule, 'error', 'Asset names that contain forbidden characters.', where); });
        if (name.length > 100) { issues.push({ rule: 'FN-03', msg: 'name is ' + name.length + ' characters; Dynamic Media shortens names over 100' }); C.add('FN-03', 'info', 'Names over 100 characters.', where); }
        if (name !== name.trim() || /\.$/.test(name) || /[\u0000-\u001F\u200B-\u200D\u2060\uFEFF]/.test(name)) { issues.push({ rule: 'FN-04', msg: 'leading or trailing space, trailing dot or hidden character' }); C.add('FN-04', 'warn', 'Names with leading or trailing spaces, a trailing dot or hidden characters.', where); }
        if (name && name.lastIndexOf('.') <= 0) { issues.push({ rule: 'FN-05', msg: 'no file extension' }); C.add('FN-05', 'warn', 'Files with no extension.', where); }
        var key = (folders.join('/') + '/' + name), lk = key.toLowerCase();
        if (seenExact[key] != null) { issues.push({ rule: 'FN-06', msg: 'identical to line ' + seenExact[key] }); C.add('FN-06', 'info', 'Identical names or names that differ only by case.', where); }
        else if (seenLower[lk] != null) { issues.push({ rule: 'FN-06', msg: 'differs only by case from line ' + seenLower[lk] }); C.add('FN-06', 'info', 'Identical names or names that differ only by case.', where); }
        if (seenExact[key] == null) seenExact[key] = idx + 1;
        if (seenLower[lk] == null) seenLower[lk] = idx + 1;
      }
      var cleanFolders = folders.map(function (f) {
        var p = folderNameProblems(f);
        p.forEach(function (x) { issues.push(x); C.add('FN-02', 'error', 'Folder names that contain forbidden characters.', where); });
        if (f !== f.trim()) { issues.push({ rule: 'FN-04', msg: 'folder "' + f + '" has a leading or trailing space' }); C.add('FN-04', 'warn', 'Names with leading or trailing spaces, a trailing dot or hidden characters.', where); }
        return p.length || f !== f.trim() ? sanitizeFolder(f.trim()) : f;
      });
      var cleanName = isFolder ? '' : (assetNameProblems(name).length || /\s/.test(name) || name !== name.trim() ? sanitizeName(name.trim()) : name);
      var suggested = cleanFolders.concat(isFolder ? [] : [cleanName]).join('/');
      rows.push({ line: idx + 1, original: line, issues: issues, suggested: suggested + (isFolder ? '/' : ''), changed: suggested + (isFolder ? '/' : '') !== norm.replace(/^\/+/, ''), assetPath: isFolder ? '' : (base || '/content/dam') + '/' + suggested });
    });
    return { rows: rows, findings: C.list(), truncated: truncated, errors: rows.filter(function (r) { return r.issues.some(function (i) { return i.rule === 'FN-01' || i.rule === 'FN-02'; }); }).length };
  }

  /* ---------- helpers for the UI ---------- */
  /* csvCell (quoting plus the spreadsheet formula guard) lives in kit.js, the shared tool helpers */
  var csvCell = (typeof KJTools !== 'undefined' ? KJTools : require('./kit.js')).csvCell;
  function toCsv(rows, sep) { return rows.map(function (r) { return r.map(function (c) { return csvCell(c, sep); }).join(sep || ','); }).join('\r\n') + '\r\n'; }
  function buildTemplate(rows) {
    var out = [['assetPath', 'dc:title', 'dc:description', 'cq:tags {{String : MULTI}}']];
    rows.filter(function (r) { return r.assetPath; }).forEach(function (r) { out.push([r.assetPath, '', '', '']); });
    return toCsv(out, ',');
  }

  function checkSizes(files, maxMiB) {
    var limit = maxMiB === '' ? null : Number(maxMiB);
    if (limit !== null && (!Number.isFinite(limit) || limit <= 0)) throw new Error('Enter a positive maximum file size in MiB.');
    var oversized = [];
    files.forEach(function (file) {
      if (!Number.isFinite(file.size) || file.size < 0) throw new Error('A selected file has an invalid size.');
      if (limit !== null && file.size > limit * 1024 * 1024) oversized.push({ path: file.webkitRelativePath || file.name, size: file.size });
    });
    return { checked: files.length, limit: limit, oversized: oversized };
  }

  var api = { parseCsv: parseCsv, parseHeader: parseHeader, checkCsv: checkCsv, checkNames: checkNames, checkSizes: checkSizes, sanitizeName: sanitizeName, sanitizeFolder: sanitizeFolder, RULES: RULES, RULE: RULE, toCsv: toCsv, buildTemplate: buildTemplate, assetNameProblems: assetNameProblems, folderNameProblems: folderNameProblems };
  root.KJAssetsCsv = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
