/* Java 25 and deprecated-API readiness checks for AEM as a Cloud Service.
   Pure functions: the package list and dates come from _data/deprecated-java-apis.yml (passed in as `data`).
   Everything runs in the browser. Nothing is uploaded. */
(function (root) {
  'use strict';
  var MAX_INPUT = 200000;
  var ACCEPTED = { '25': 'ok', '21': 'ok', '17': 'ok', '11': 'ok', '8': 'unsupported' };

  function str(x) { return typeof x === 'string' ? x : ''; }
  function cap(text, label) {
    text = str(text);
    if (text.length > MAX_INPUT) throw new RangeError(label + ' is larger than 200 KB. Paste a smaller excerpt, for example one module.');
    return text;
  }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function lineOf(text, index) { var n = 1; for (var i = 0; i < index; i++) if (text.charCodeAt(i) === 10) n++; return n; }

  function packageList(data) {
    if (!data || !Array.isArray(data.packages)) throw new TypeError('Package data is missing.');
    var out = [];
    data.packages.forEach(function (p) { out.push({ set: 'second', prefix: p.prefix, note: p.note, artifacts: p.artifacts || [] }); });
    ((data.first_set && data.first_set.packages) || []).forEach(function (p) { out.push({ set: 'first', prefix: p.prefix, note: p.note, artifacts: p.artifacts || [] }); });
    return out;
  }

  function artifactMatches(pattern, g, a) {
    var parts = pattern.split(':'), pg = parts[0], pa = parts[1] || '*';
    if (g !== pg) return false;
    if (pa === '*') return true;
    if (pa.charAt(pa.length - 1) === '*') return a.indexOf(pa.slice(0, -1)) === 0;
    return a === pa;
  }

  /* Finds deprecated package names and known Maven coordinates in pasted text. Returns one entry per package. */
  function scan(text, data) {
    text = cap(text, 'The input');
    var list = packageList(data), lines = text.split(/\r?\n/), hits = {};
    function add(pkg, line, kind, snippet) {
      var h = hits[pkg.prefix] || (hits[pkg.prefix] = { prefix: pkg.prefix, set: pkg.set, note: pkg.note, lines: [], kinds: {} });
      h.kinds[kind] = true;
      if (h.lines.length < 5 && h.lines.indexOf(line) < 0) h.lines.push(line);
    }
    list.forEach(function (pkg) {
      var re = new RegExp('(^|[^A-Za-z0-9_.$])' + esc(pkg.prefix) + '(?![A-Za-z0-9_$])');
      lines.forEach(function (l, i) {
        if (l.length > 2000) l = l.slice(0, 2000);
        if (re.test(l)) add(pkg, i + 1, /^\s*import\s/.test(l) ? 'import' : 'text');
      });
    });
    var coords = [], m;
    lines.forEach(function (l, i) {
      if (l.length > 2000) l = l.slice(0, 2000);
      var re1 = /([A-Za-z0-9_.\-]{1,100}):([A-Za-z0-9_.\-]{1,100}):(?:jar|bundle|pom|war|zip|content-package)\b/g;
      while ((m = re1.exec(l)) !== null && coords.length < 5000) coords.push({ g: m[1], a: m[2], line: i + 1 });
    });
    var re2 = /<groupId>\s{0,50}([^<\s]{1,200})\s{0,50}<\/groupId>\s{0,50}<artifactId>\s{0,50}([^<\s]{1,200})\s{0,50}<\/artifactId>/g;
    while ((m = re2.exec(text)) !== null && coords.length < 5000) coords.push({ g: m[1], a: m[2], line: lineOf(text, m.index) });
    coords.slice(0, 5000).forEach(function (c) {
      list.forEach(function (pkg) {
        if (pkg.artifacts.some(function (p) { return artifactMatches(p, c.g, c.a); })) add(pkg, c.line, 'artifact');
      });
    });
    return Object.keys(hits).map(function (k) { return hits[k]; }).sort(function (a, b) {
      return (a.set === b.set ? 0 : a.set === 'second' ? -1 : 1) || (a.prefix < b.prefix ? -1 : 1);
    });
  }

  /* Contents of .cloudmanager/java-version. Adobe: only the major version; other values are ignored. */
  function checkJavaVersionFile(text) {
    text = cap(text, 'The java-version text');
    var v = text.replace(/^\uFEFF/, '').trim();
    if (!v) return { level: 'info', text: 'No java-version value given. Without the file Cloud Manager runs Maven on its default JDK (8u401), which is not supported for AEM Cloud Service projects.' };
    if (!/^\d+$/.test(v)) return { level: 'error', value: v, text: 'The file must contain only the major version, such as 25 or 21. Adobe says other values are ignored, so this would fall back to the default JDK 8.' };
    if (v === '25') return { level: 'info', value: v, text: 'Java 25. Adobe recommends it. Building with JDK 25 also opts the environment into the Java 25 runtime, and removing AEM_JAVA_25_OPT_IN does not undo that.' };
    if (ACCEPTED[v] === 'ok') return { level: 'ok', value: v, text: 'Java ' + v + ' is accepted. All environments move to the Java 25 runtime in May 2027, so test on 25 before then.' };
    if (v === '8') return { level: 'error', value: v, text: 'Java 8 is still accepted but no longer supported for AEM Cloud Service projects.' };
    return { level: 'error', value: v, text: 'Adobe accepts 25, 21, 17 or 11. Other values are ignored, so this would fall back to the default JDK 8.' };
  }

  function cmpVersion(a, b) {
    var x = String(a).split(/[.\-]/), y = String(b).split(/[.\-]/);
    for (var i = 0; i < 3; i++) { var d = (parseInt(x[i], 10) || 0) - (parseInt(y[i], 10) || 0); if (d) return d < 0 ? -1 : 1; }
    return 0;
  }

  /* pom.xml / toolchains.xml text: compiler release, toolchain JDK and plugin versions. */
  function checkBuildSettings(text) {
    text = cap(text, 'The build text');
    var out = [], m, seen = false;
    var re = /<(maven\.compiler\.release|maven\.compiler\.source|maven\.compiler\.target)>\s*([^<\s]+)\s*<\//g;
    while ((m = re.exec(text)) !== null) {
      seen = true;
      var key = m[1].replace('maven.compiler.', ''), val = m[2];
      if (/^\$\{/.test(val)) out.push({ level: 'info', text: key + ' is the property ' + val + '. Check its value where it is defined.' });
      else if (key === 'release') out.push({ level: val === '25' || val === '21' || val === '17' || val === '11' ? 'ok' : 'warn', text: 'maven.compiler.release is ' + val + '. A release below 25 still runs on the Java 25 runtime; target 25 only if you want Java 25 language features and APIs.' });
      else out.push({ level: 'warn', text: 'maven.compiler.' + key + ' is ' + val + '. Prefer maven.compiler.release, which also pins the API level, not just the bytecode.' });
    }
    var rel = /<release>\s{0,20}([^<\s]{1,50})\s{0,20}<\/release>/g;
    while ((m = rel.exec(text)) !== null) { seen = true; out.push({ level: 'info', text: 'Compiler <release> is ' + m[1] + '.' }); }
    var tc = /<jdk>[\s\S]{0,300}?<version>\s*([^<\s]+)\s*<\/version>/g;
    while ((m = tc.exec(text)) !== null) {
      seen = true;
      var tv = m[1];
      out.push({ level: /^(25|21|17|11)(\D|$)/.test(tv) ? 'ok' : 'warn', text: 'Toolchain JDK version ' + tv + '. Keep this value and the .cloudmanager/java-version file in step, so your laptop and the pipeline build with the same JDK.' });
    }
    var jac = /<artifactId>jacoco-maven-plugin<\/artifactId>\s*<version>\s*([^<\s]+)\s*<\/version>/.exec(text);
    if (jac && !/^\$\{/.test(jac[1])) out.push(cmpVersion(jac[1], '0.8.14') < 0
      ? { level: 'warn', text: 'JaCoCo ' + jac[1] + ' is older than 0.8.14, which Adobe lists for JDK 25 builds.' }
      : { level: 'ok', text: 'JaCoCo ' + jac[1] + ' meets the 0.8.14 minimum Adobe lists for JDK 25 builds.' });
    var ana = /<artifactId>aemanalyser-maven-plugin<\/artifactId>\s*<version>\s*([^<\s]+)\s*<\/version>/.exec(text);
    if (ana && !/^\$\{/.test(ana[1])) out.push(cmpVersion(ana[1], '1.6.16') < 0
      ? { level: 'warn', text: 'aemanalyser-maven-plugin ' + ana[1] + ' is older than 1.6.16, the version Adobe lists for Java 21 and 17 builds.' }
      : { level: 'ok', text: 'aemanalyser-maven-plugin ' + ana[1] + ' meets the 1.6.16 minimum Adobe lists.' });
    if (!seen && !jac && !ana) out.push({ level: 'info', text: 'No compiler release, toolchain, JaCoCo or analyser version found in this text. Paste the parent pom or a pom with the build section.' });
    return out;
  }

  function toTime(d) { return d instanceof Date ? d.getTime() : Date.parse(String(d)); }
  function fmt(d) {
    var t = new Date(toTime(d)), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return t.getUTCDate() + ' ' + M[t.getUTCMonth()] + ' ' + t.getUTCFullYear();
  }

  /* Both published date sets, merged into one dated timeline with status against `today`. */
  function timeline(data, today) {
    if (!data || !data.dates) throw new TypeError('Date data is missing.');
    var now = today ? toTime(today) : Date.now(), dp = data.dates.deprecation_page, rn = data.dates.release_notes_2026_11, jr = data.java_runtime || {};
    var ev = [
      { date: jr.sdk_supports_java_25, label: 'SDK supports the Java 25 runtime', source: 'Release notes' },
      { date: jr.opt_in_available, label: 'Java 25 runtime can be enabled per environment (AEM_JAVA_25_OPT_IN)', source: 'Release notes' },
      { date: dp.sdk_removal, label: 'Second set of nine packages removed from the SDK', source: 'Deprecation page (updated 15 Dec 2026)' },
      { date: rn.removal, label: 'Removal date given in the 2026.11.0 notes', source: '2026.11.0 notes (differs by one day)' },
      { date: dp.cloud_manager_pause, label: 'Cloud Manager pauses deployments that reference them', source: 'Deprecation page' },
      { date: dp.cloud_manager_fail, label: 'Cloud Manager fails those deployments', source: 'Deprecation page' },
      { date: dp.new_releases_removal, label: 'Removed from new AEM releases', source: 'Deprecation page' }
    ].filter(function (e) { return e.date; }).map(function (e) {
      var t = toTime(e.date);
      return { date: fmt(e.date), time: t, label: e.label, source: e.source, status: t <= now ? 'past' : 'upcoming', days: Math.round((t - now) / 86400000) };
    });
    ev.push({ date: jr.lower_environments, time: Date.UTC(2027, 0, 1), label: 'Sandboxes and lower environments (RDE, Dev) move to the Java 25 runtime', source: 'Release notes', status: now >= Date.UTC(2027, 0, 1) ? 'under way' : 'upcoming', days: null });
    ev.push({ date: jr.all_environments, time: Date.UTC(2027, 4, 1), label: 'All environments, including staging and production, move to Java 25; Java 21 runtime retired', source: 'Release notes', status: now >= Date.UTC(2027, 4, 1) ? 'under way' : 'upcoming', days: null });
    return ev.sort(function (a, b) { return a.time - b.time; });
  }

  /* One call for the page: { deps, javaVersion, build, timeline }. Each part is optional. */
  function analyse(input, data, today) {
    input = input || {};
    var scanText = str(input.text), out = { hits: [], javaVersion: null, build: [], timeline: timeline(data, today) };
    if (scanText.trim()) { out.hits = scan(scanText, data); out.build = checkBuildSettings(scanText); }
    if (str(input.javaVersion).trim()) out.javaVersion = checkJavaVersionFile(input.javaVersion);
    return out;
  }

  var api = { MAX_INPUT: MAX_INPUT, scan: scan, checkJavaVersionFile: checkJavaVersionFile, checkBuildSettings: checkBuildSettings, timeline: timeline, analyse: analyse, cmpVersion: cmpVersion };
  root.KJJava25 = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
