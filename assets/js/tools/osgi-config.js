/* OSGi configuration generator and linter for AEM as a Cloud Service (.cfg.json). Runs in the browser; nothing is uploaded.
   Sources (Adobe Experience League unless noted):
   - "Configuring OSGi for AEM as a Cloud Service": .cfg.json format, run mode folders (config.<author|publish>.<dev|stage|prod>), resolution per PID (highest number of matching run modes wins for the
     whole PID), no custom run modes, no config.preview folder, value types (inline, $[secret:NAME], $[env:NAME]), when to use each, variable naming (2-100 characters, [a-zA-Z_][a-zA-Z_0-9]*,
     values up to 2048 characters, reserved prefixes INTERNAL_, ADOBE_, CONST_, AEM_), default values ($[env:NAME;default=value]), placeholders not usable in repoinit.
   - "Logging for AEM as a Cloud Service": the Sling logging factory properties and what must not be changed.
   - "Cross-Origin Resource Sharing (CORS) configuration with AEM Headless": CORS policy factory properties and the ":Integer" type suffix.
   - "SQL connections using JDBC DataSourcePool": datasource.name, jdbc.driver.class, jdbc.connection.uri, jdbc.username, jdbc.password.
   - Apache Sling "Eventing and Job Handling": queue.name, queue.type, queue.topics, queue.maxparallel, queue.retries, queue.retrydelay, queue.priority, queue.keepJobs, service.ranking.
   It checks the file you describe against the documented rules; it cannot see your project, your environments or the components you configure. */
(function (root) {
  'use strict';

  var FOLDERS = ['config', 'config.author', 'config.publish', 'config.dev', 'config.stage', 'config.prod',
    'config.author.dev', 'config.author.stage', 'config.author.prod', 'config.publish.dev', 'config.publish.stage', 'config.publish.prod'];
  var VAR_RE = /^[a-zA-Z_][a-zA-Z_0-9]*$/;
  var SECRETISH = /(password|passwd|pwd|secret|token|api[-_.]?key|apikey|credential|private[-_.]?key|client[-_.]?secret|auth[-_.]?key)/i;
  var TYPES = ['String', 'String[]', 'Boolean', 'Long', 'Integer', 'Double', 'Secret', 'Env'];

  var RULES = [
    ['OS-01', 'error', 'Secret values (passwords, API keys, tokens) must use $[secret:NAME], not a literal in Git.', 'Configuring OSGi: when to use secret environment-specific values'],
    ['OS-02', 'error', 'Variable names must be 2 to 100 characters and match [a-zA-Z_][a-zA-Z_0-9]*.', 'Configuring OSGi: variable naming'],
    ['OS-03', 'error', 'Variable names starting with INTERNAL_, ADOBE_ or CONST_ are reserved and are ignored; do not reference INTERNAL_ or ADOBE_ variables.', 'Configuring OSGi: variable naming'],
    ['OS-04', 'info', 'Variables starting with AEM_ are product-defined public API. Use them, but do not define your own with this prefix.', 'Configuring OSGi: variable naming'],
    ['OS-05', 'warn', 'An environment placeholder with no default stays unresolved (the literal $[env:NAME]) where no value is set. Add ;default=value.', 'Configuring OSGi: default values'],
    ['OS-06', 'warn', 'Non-secret environment placeholders are meant for development environments and the preview tier, not for Stage and Production.', 'Configuring OSGi: when to use non-secret environment-specific values'],
    ['OS-07', 'error', 'Variable values and defaults must not exceed 2048 characters.', 'Configuring OSGi: variable naming'],
    ['OS-08', 'error', 'The folder must be config or config.<author|publish>.<dev|stage|prod>. Custom run modes and config.preview are not supported.', 'Configuring OSGi: run mode resolution'],
    ['OS-09', 'warn', 'The same PID in more than one run mode folder is not merged: the folder with the most matching run modes replaces the whole PID.', 'Configuring OSGi: run mode resolution'],
    ['OS-10', 'error', 'The file must be valid JSON in the .cfg.json format (no trailing commas, no missing commas).', 'Configuring OSGi: OSGi configuration files'],
    ['OS-11', 'error', 'The file name must be <pid>.cfg.json, or <factoryPid>~<name>.cfg.json (a hyphen separator also appears in Adobe documentation). Older .cfg, .config and sling:OsgiConfig formats are superseded.', 'Configuring OSGi: writing OSGi configurations'],
    ['OS-12', 'warn', 'Do not use an environment placeholder to override an Adobe-defined configuration; use it for your own components. Placeholders cannot be used in repoinit.', 'Configuring OSGi: environment-specific configuration values'],
    ['OS-13', 'error', 'The default Sling logging configuration (LogManager) must not be changed, and logger configurations must keep logs/error.log and the default pattern.', 'Logging for AEM as a Cloud Service: configuring loggers'],
    ['OS-14', 'warn', 'Adobe recommends DEBUG for development, WARN for Stage and ERROR for Production log levels.', 'Logging for AEM as a Cloud Service: AEM Java logging'],
    ['OS-15', 'warn', 'A CORS policy needs alloworigin or alloworiginregexp, and credentials must not be combined with a wildcard origin.', 'CORS configuration with AEM Headless; CORS specification'],
    ['OS-16', 'warn', 'Property names must be unique and not empty; array items should all be the same type.', 'Checked here'],
    ['OS-17', 'info', 'A secret placeholder with a default would put a secret in Git. Remove the default.', 'Configuring OSGi: default values apply to environment and secret values']
  ];
  var RULE = {}; RULES.forEach(function (r) { RULE[r[0]] = { id: r[0], level: r[1], text: r[2], source: r[3] }; });

  var PRESETS = {
    custom: { label: 'Custom component or any PID', pid: 'com.example.myapp.core.impl.MyServiceImpl', factory: false, props: [
      { key: 'connection.timeout', type: 'Long', value: '1000' }, { key: 'api.url', type: 'Env', value: 'https://api.example.com', name: 'API_URL' }, { key: 'api.key', type: 'Secret', name: 'API_KEY' }] },
    logger: { label: 'Sling logging: logger for your package', pid: 'org.apache.sling.commons.log.LogManager.factory.config', factory: true, name: 'myapp', props: [
      { key: 'org.apache.sling.commons.log.names', type: 'String[]', value: 'com.example.myapp' }, { key: 'org.apache.sling.commons.log.level', type: 'String', value: 'debug' }, { key: 'org.apache.sling.commons.log.file', type: 'String', value: 'logs/error.log' }] },
    cors: { label: 'CORS policy (AEM headless)', pid: 'com.adobe.granite.cors.impl.CORSPolicyImpl', factory: true, name: 'myapp-graphql', props: [
      { key: 'alloworigin', type: 'String[]', value: 'https://www.example.com' }, { key: 'alloworiginregexp', type: 'String[]', value: '' },
      { key: 'allowedpaths', type: 'String[]', value: '/graphql/execute.json/.*' }, { key: 'supportedmethods', type: 'String[]', value: 'GET\nHEAD\nPOST' },
      { key: 'supportedheaders', type: 'String[]', value: 'Origin\nAccept\nX-Requested-With\nContent-Type\nAccess-Control-Request-Method\nAccess-Control-Request-Headers' },
      { key: 'exposedheaders', type: 'String[]', value: '' }, { key: 'maxage', type: 'Integer', value: '1800' }, { key: 'supportscredentials', type: 'Boolean', value: 'false' }] },
    jdbc: { label: 'JDBC data source pool', pid: 'com.day.commons.datasource.jdbcpool.JdbcPoolService', factory: true, name: 'myapp-mysql', props: [
      { key: 'datasource.name', type: 'String', value: 'myapp-mysql' }, { key: 'jdbc.driver.class', type: 'String', value: 'com.mysql.jdbc.Driver' },
      { key: 'jdbc.connection.uri', type: 'Env', value: 'jdbc:mysql://proxy.tunnel:30001/myapp', name: 'MYSQL_URI' }, { key: 'jdbc.username', type: 'Env', value: 'mysql-user', name: 'MYSQL_USERNAME' }, { key: 'jdbc.password', type: 'Secret', name: 'MYSQL_PASSWORD' }] },
    queue: { label: 'Sling job queue', pid: 'org.apache.sling.event.jobs.QueueConfiguration', factory: true, name: 'myapp-imports', props: [
      { key: 'queue.name', type: 'String', value: 'myapp-imports' }, { key: 'queue.type', type: 'String', value: 'ORDERED' }, { key: 'queue.topics', type: 'String[]', value: 'com/example/myapp/import/*' },
      { key: 'queue.maxparallel', type: 'Long', value: '1' }, { key: 'queue.retries', type: 'Long', value: '5' }, { key: 'queue.retrydelay', type: 'Long', value: '60000' }, { key: 'queue.priority', type: 'String', value: 'NORM' }, { key: 'queue.keepJobs', type: 'Boolean', value: 'false' }] },
    scheduler: { label: 'Sling Commons scheduler task (not guaranteed: prefer Sling Jobs)', pid: 'com.example.myapp.core.schedulers.NightlySync', factory: false, props: [
      { key: 'scheduler.expression', type: 'String', value: '0 30 2 * * ?' }, { key: 'scheduler.concurrent', type: 'Boolean', value: 'false' }] }
  };

  /* ---------- naming ---------- */
  function checkFolder(f) {
    if (FOLDERS.indexOf(f) > -1) return null;
    if (f === 'config.preview') return 'config.preview is not supported. The preview tier inherits the publish tier configuration.';
    return '"' + f + '" is not a valid folder. Use config, or config.<author|publish>.<dev|stage|prod> in that order.';
  }
  function fileName(pid, o) {
    o = o || {};
    var name = (o.factory && o.name ? (o.sep === '-' ? '-' : '~') + o.name : '');
    return pid + name + '.cfg.json';
  }
  function filePath(app, folder, fname) { return 'ui.config/src/main/content/jcr_root/apps/' + (app || 'myapp') + '/osgiconfig/' + folder + '/' + fname; }
  function checkPid(pid) { return /^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)+$/.test(pid) || /^[A-Za-z_][\w.\-]*$/.test(pid); }
  function checkInstanceName(n) { return /^[A-Za-z0-9][A-Za-z0-9_\-.]*$/.test(n); }

  /* ---------- placeholders ---------- */
  /* mode 'define' is for variables you create; 'ref' is for placeholders that point at a variable (referencing AEM_ product variables is normal). */
  function checkVarName(name, kind, mode) {
    var out = [];
    if (!name || name.length < 2 || name.length > 100 || !VAR_RE.test(name)) out.push({ rule: 'OS-02', msg: 'Variable name "' + name + '" must be 2 to 100 characters and match [a-zA-Z_][a-zA-Z_0-9]*.' });
    if (/^(INTERNAL_|ADOBE_|CONST_)/.test(name || '')) out.push({ rule: 'OS-03', msg: 'Variable "' + name + '" uses a reserved prefix (INTERNAL_, ADOBE_ or CONST_). Adobe ignores customer values for these.' });
    if (mode !== 'ref' && /^AEM_/.test(name || '')) out.push({ rule: 'OS-04', msg: 'Variable "' + name + '" uses the AEM_ prefix, which is reserved for product-defined variables such as AEM_PROXY_HOST. Do not define your own.' });
    return out;
  }
  function placeholder(kind, name, def) {
    if (kind === 'secret') return '$[secret:' + name + (def != null && def !== '' ? ';default=' + def : '') + ']';
    return '$[env:' + name + (def != null && def !== '' ? ';default=' + def : '') + ']';
  }
  var PH_RE = /\$\[(env|secret):([^;\]]*)(?:;default=([^\]]*))?\]/g;
  function findPlaceholders(str) {
    var out = [], m; PH_RE.lastIndex = 0;
    while ((m = PH_RE.exec(String(str)))) out.push({ kind: m[1], name: m[2], def: m[3] });
    return out;
  }

  /* ---------- building ---------- */
  function splitLines(v) { return String(v == null ? '' : v).split(/\r\n|\r|\n/).map(function (s) { return s.trim(); }).filter(function (s) { return s !== ''; }); }
  /* Returns { obj, order[] } where order keeps insertion order. Type suffixes follow the Sling cfg.json convention (key:Integer). */
  function buildObject(props) {
    var out = {}, errors = [];
    props.forEach(function (p) {
      var key = String(p.key == null ? '' : p.key).trim(); if (!key) return;
      var t = p.type || 'String', v = p.value, jk = key;
      try {
        if (t === 'Secret') out[jk] = placeholder('secret', p.name || '', p.def);
        else if (t === 'Env') out[jk] = placeholder('env', p.name || '', v === '' ? p.def : v);
        else if (t === 'String[]') out[jk] = splitLines(v);
        else if (t === 'Boolean') out[jk] = String(v).trim().toLowerCase() === 'true';
        else if (t === 'Long') { var n = Number(String(v).trim()); if (!isFinite(n) || String(v).trim() === '') throw new Error('not a number'); out[jk] = Math.trunc(n); }
        else if (t === 'Integer') { var i = Number(String(v).trim()); if (!isFinite(i) || String(v).trim() === '') throw new Error('not a number'); out[jk + ':Integer'] = Math.trunc(i); }
        else if (t === 'Double') { var d = Number(String(v).trim()); if (!isFinite(d) || String(v).trim() === '') throw new Error('not a number'); out[jk + ':Double'] = d; }
        else out[jk] = String(v == null ? '' : v);
      } catch (e) { errors.push({ rule: 'OS-10', msg: 'Property "' + key + '" is typed ' + t + ' but its value "' + v + '" is ' + e.message + '.' }); }
    });
    return { obj: out, errors: errors };
  }
  function toJson(obj) { return JSON.stringify(obj, null, 2) + '\n'; }

  /* ---------- checking a described config ---------- */
  function checkValueNode(path, value, ctx, F) {
    if (typeof value === 'string') {
      var phs = findPlaceholders(value);
      phs.forEach(function (ph) {
        checkVarName(ph.name, ph.kind, 'ref').forEach(function (f) { F.add(f.rule, f.msg, path); });
        if (ph.def != null && ph.def.length > 2048) F.add('OS-07', 'The default for ' + ph.name + ' is ' + ph.def.length + ' characters.', path);
        if (ph.kind === 'env' && (ph.def == null)) F.add('OS-05', '$[env:' + ph.name + '] has no default.', path);
        if (ph.kind === 'env' && /^config\.(?:(?:author|publish)\.)?(stage|prod)$/.test(ctx.folder || '') ) F.add('OS-06', '$[env:' + ph.name + '] is used in ' + ctx.folder + '. Prefer an inline value for Stage and Production.', path);
        if (ph.kind === 'secret' && ph.def != null) F.add('OS-17', '$[secret:' + ph.name + '] has a default value, which would be stored in Git.', path);
        if (ph.kind === 'env' && /^(com\.adobe\.|com\.day\.)/.test(ctx.pid || '') && !ctx.factory) F.add('OS-12', '$[env:' + ph.name + '] is used in the Adobe-defined configuration ' + ctx.pid + '. Adobe says to use environment placeholders for your own components, not to override Adobe-defined configuration.', path);
      });
      if (!phs.length && SECRETISH.test(path.split('.').pop() || path) && value.trim() !== '' && !/^\$\[/.test(value)) F.add('OS-01', 'Property "' + path + '" looks like a secret but holds a literal value. Use $[secret:NAME] and set the value with the Cloud Manager API or CLI.', path);
    } else if (Array.isArray(value)) {
      var kinds = {}; value.forEach(function (v) { kinds[typeof v] = 1; }); if (Object.keys(kinds).length > 1) F.add('OS-16', 'Property "' + path + '" mixes value types in one array.', path);
      value.forEach(function (v, i) { checkValueNode(path + '[' + i + ']', v, ctx, F); });
    }
  }
  function Findings() { this.list = []; this.seen = {}; }
  Findings.prototype.add = function (rule, msg, where) {
    var k = rule + '|' + msg; if (this.seen[k]) return; this.seen[k] = 1;
    this.list.push({ rule: rule, level: RULE[rule].level, message: msg, where: where || '' });
  };
  Findings.prototype.sorted = function () { var r = { error: 0, warn: 1, info: 2 }; return this.list.slice().sort(function (a, b) { return r[a.level] - r[b.level] || a.rule.localeCompare(b.rule); }); };

  function checkObject(obj, ctx, F) {
    F = F || new Findings(); ctx = ctx || {};
    var folderProblem = ctx.folder != null ? checkFolder(ctx.folder) : null; if (folderProblem) F.add('OS-08', folderProblem, ctx.folder);
    if (ctx.pid === 'org.apache.sling.commons.log.LogManager') F.add('OS-13', 'Do not configure org.apache.sling.commons.log.LogManager. Its default level must stay INFO and Adobe says changing it can cause availability issues.', ctx.pid);
    Object.keys(obj).forEach(function (rawKey) {
      var key = rawKey.replace(/:(Integer|Double|Float|Long|Short|Byte|Character|Boolean|String)$/, '');
      checkValueNode(key, obj[rawKey], ctx, F);
    });
    // logger specific
    if (/^org\.apache\.sling\.commons\.log\.LogManager\.factory\.config$/.test(ctx.pid || '')) {
      if ('org.apache.sling.commons.log.file' in obj && obj['org.apache.sling.commons.log.file'] !== 'logs/error.log') F.add('OS-13', 'org.apache.sling.commons.log.file must stay logs/error.log.', 'org.apache.sling.commons.log.file');
      if ('org.apache.sling.commons.log.pattern' in obj) F.add('OS-13', 'org.apache.sling.commons.log.pattern must not be changed.', 'org.apache.sling.commons.log.pattern');
      var lvl = String(obj['org.apache.sling.commons.log.level'] || '').toLowerCase(), env = /(stage|prod)$/.exec(ctx.folder || '');
      if (env && env[1] === 'prod' && lvl && lvl !== 'error') F.add('OS-14', 'Log level "' + lvl + '" in a production folder. Adobe recommends ERROR for Production.', 'org.apache.sling.commons.log.level');
      if (env && env[1] === 'stage' && lvl && ['warn', 'error'].indexOf(lvl) < 0) F.add('OS-14', 'Log level "' + lvl + '" in a Stage folder. Adobe recommends WARN for Stage.', 'org.apache.sling.commons.log.level');
      if (!ctx.folder || ctx.folder === 'config') { if (lvl === 'debug') F.add('OS-14', 'DEBUG in the shared config folder applies to Stage and Production too. Put debug in config.dev only.', 'org.apache.sling.commons.log.level'); }
    }
    if (/CORSPolicyImpl$/.test(ctx.pid || '')) {
      var ao = [].concat(obj.alloworigin || []).filter(Boolean), re = [].concat(obj.alloworiginregexp || []).filter(Boolean);
      if (!ao.length && !re.length) F.add('OS-15', 'Neither alloworigin nor alloworiginregexp has a value. The policy would match no origin.', 'alloworigin');
      if (obj.supportscredentials === true && (ao.indexOf('*') > -1 || re.some(function (r) { return r === '.*' || r === '*'; }))) F.add('OS-15', 'supportscredentials is true with a wildcard origin. Browsers reject this, and it signals an over-broad policy.', 'supportscredentials');
    }
    return F;
  }

  function describe(spec) {
    // spec: { app, pid, factory, name, sep, folders[], props[] } -> { files:[{path, content, folder}], findings, byFolder }
    var F = new Findings(), files = [];
    var pid = String(spec.pid || '').trim(), name = String(spec.name || '').trim();
    if (!pid) F.add('OS-11', 'Enter a PID.', 'pid'); else if (!checkPid(pid)) F.add('OS-11', 'The PID "' + pid + '" does not look like a Java class name or configuration PID.', 'pid');
    if (spec.factory) { if (!name) F.add('OS-11', 'A factory configuration needs an instance name for the file name.', 'name'); else if (!checkInstanceName(name)) F.add('OS-11', 'The instance name "' + name + '" should start with a letter or digit and contain only letters, digits, dots, hyphens and underscores.', 'name'); }
    var folders = (spec.folders && spec.folders.length ? spec.folders : ['config']);
    var built = buildObject(spec.props || []); built.errors.forEach(function (e) { F.add(e.rule, e.msg); });
    var keys = {}; (spec.props || []).forEach(function (p) { var k = String(p.key || '').trim(); if (!k) return; if (keys[k]) F.add('OS-16', 'Property "' + k + '" appears more than once.', k); keys[k] = 1; });
    (spec.props || []).forEach(function (p) { if (p.type === 'Secret' || p.type === 'Env') { checkVarName(p.name, p.type.toLowerCase()).forEach(function (f) { F.add(f.rule, f.msg, p.key); }); if (p.def != null && String(p.def).length > 2048) F.add('OS-07', 'Default for ' + p.name + ' is too long.', p.key); } });
    folders.forEach(function (f) {
      checkObject(built.obj, { folder: f, pid: pid, factory: !!spec.factory }, F);
      var fname = fileName(pid, { factory: spec.factory, name: name, sep: spec.sep });
      files.push({ folder: f, name: fname, path: filePath(spec.app, f, fname), content: toJson(built.obj) });
    });
    if (folders.length > 1) F.add('OS-09', 'The file is generated in ' + folders.length + ' folders. At runtime only the folder with the most matching run modes applies, and it replaces this PID completely. Keep every copy complete.', pid);
    var vars = {}; (spec.props || []).forEach(function (p) { if ((p.type === 'Secret' || p.type === 'Env') && p.name) vars[p.name] = { secret: p.type === 'Secret', def: p.def }; });
    return { files: files, findings: F.sorted(), object: built.obj, vars: vars };
  }

  /* ---------- lint an existing file ---------- */
  function stripComments(s) { return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'\\])\/\/[^\n]*/g, '$1'); }
  function lintFile(text, fname, folder) {
    var F = new Findings(), obj = null, pid = '', factory = false;
    fname = String(fname || '').trim(); folder = String(folder || '').trim();
    if (fname) {
      var m = fname.match(/^(.+?)\.(cfg\.json|cfg|config|xml|json)$/);
      if (!m) F.add('OS-11', 'The file name "' + fname + '" does not end in .cfg.json.', fname);
      else {
        if (m[2] !== 'cfg.json') F.add('OS-11', 'Extension .' + m[2] + ' is a superseded format on AEM as a Cloud Service. Use .cfg.json.', fname);
        var base = m[1], t = base.indexOf('~');
        if (t > 0) { pid = base.slice(0, t); factory = true; }
        else { var hy = base.indexOf('-'); if (hy > 0 && base.slice(0, hy).indexOf('.') > 0) { pid = base.slice(0, hy); factory = true; } else pid = base; }
      }
    }
    if (folder) { var fp = checkFolder(folder.replace(/^.*\//, '')); if (fp) F.add('OS-08', fp, folder); }
    var src = String(text || ''); if (!src.trim()) { F.add('OS-10', 'The file is empty.'); return { findings: F.sorted(), pid: pid, factory: factory }; }
    try { obj = JSON.parse(src); }
    catch (e) {
      var stripped = stripComments(src), ok = false;
      try { obj = JSON.parse(stripped); ok = true; F.add('OS-10', 'The file contains comments, which are not valid JSON. Remove them unless you have confirmed every tool in your pipeline accepts them.'); } catch (e2) { /* fall through */ }
      if (!ok) { var pos = /position (\d+)/.exec(e.message), line = pos ? src.slice(0, +pos[1]).split('\n').length : null; F.add('OS-10', 'Not valid JSON' + (line ? ' near line ' + line : '') + ': ' + e.message.replace(/^JSON\.parse: /, '') + '. Check for a missing comma between properties, a trailing comma or an unquoted key.', ''); return { findings: F.sorted(), pid: pid, factory: factory }; }
    }
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) { F.add('OS-10', 'The top level must be a JSON object of properties.'); return { findings: F.sorted(), pid: pid, factory: factory }; }
    // duplicate keys (JSON.parse keeps the last)
    var keyRe = /"((?:[^"\\]|\\.)*)"\s*:/g, seen = {}, km; while ((km = keyRe.exec(src))) { if (seen[km[1]] && Object.keys(obj).indexOf(km[1]) > -1) F.add('OS-16', 'The key "' + km[1] + '" appears more than once at some level.', km[1]); seen[km[1]] = 1; }
    if (!Object.keys(obj).length) F.add('OS-16', 'The configuration has no properties.');
    checkObject(obj, { folder: folder ? folder.replace(/^.*\//, '') : null, pid: pid, factory: factory }, F);
    return { findings: F.sorted(), pid: pid, factory: factory, object: obj };
  }

  /* ---------- Cloud Manager commands ---------- */
  function cliCommands(vars) {
    if (!vars || typeof vars !== 'object') return '';   // vars is { NAME: { secret } }; a string would be read as one name per character
    var names = Object.keys(vars); if (!names.length) return '';
    var secrets = names.filter(function (n) { return vars[n].secret; }), plain = names.filter(function (n) { return !vars[n].secret; });
    var out = ['# Replace <PROGRAM_ID> and <ENVIRONMENT_ID>. Run aio cloudmanager:set-environment-variables --help to confirm the flags for your plugin version.'];
    if (secrets.length) out.push('aio cloudmanager:set-environment-variables --programId=<PROGRAM_ID> <ENVIRONMENT_ID> ' + secrets.map(function (n) { return '--secret ' + n + ' "<value>"'; }).join(' '));
    if (plain.length) out.push('aio cloudmanager:set-environment-variables --programId=<PROGRAM_ID> <ENVIRONMENT_ID> ' + plain.map(function (n) { return '--variable ' + n + ' "<value>"'; }).join(' '));
    return out.join('\n') + '\n';
  }

  var api = { FOLDERS: FOLDERS, TYPES: TYPES, RULES: RULES, PRESETS: PRESETS, checkFolder: checkFolder, fileName: fileName, filePath: filePath, checkVarName: checkVarName, placeholder: placeholder, findPlaceholders: findPlaceholders, buildObject: buildObject, toJson: toJson, describe: describe, lintFile: lintFile, cliCommands: cliCommands, splitLines: splitLines };
  root.KJOsgi = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
