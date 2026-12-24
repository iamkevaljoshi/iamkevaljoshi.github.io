const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const tool = require('../assets/js/tools/java25.js');

/* Minimal reader for _data/deprecated-java-apis.yml (no YAML dependency in this repo). */
function loadData() {
  const text = fs.readFileSync(path.join(__dirname, '..', '_data', 'deprecated-java-apis.yml'), 'utf8');
  const pick = (re) => (re.exec(text) || [])[1];
  const pkgs = (block) => [...block.matchAll(/\{ prefix: "([^"]+)"(?:, artifacts: \[([^\]]*)\])?/g)].map((m) => ({
    prefix: m[1], note: '', artifacts: m[2] ? [...m[2].matchAll(/"([^"]+)"/g)].map((x) => x[1]) : [] }));
  const [second, first] = text.split(/^first_set:/m);
  return {
    verified: pick(/^verified: (\S+)/m), source: pick(/^source: (\S+)/m),
    dates: {
      release_notes_2026_11: { removal: pick(/removal: (\S+)/) },
      deprecation_page: { sdk_removal: pick(/sdk_removal: (\S+)/), cloud_manager_pause: pick(/cloud_manager_pause: (\S+)/), cloud_manager_fail: pick(/cloud_manager_fail: (\S+)/), new_releases_removal: pick(/new_releases_removal: (\S+)/) }
    },
    java_runtime: { sdk_supports_java_25: pick(/sdk_supports_java_25: (\S+)/), opt_in_available: pick(/opt_in_available: (\S+)/), lower_environments: 'January to April 2027', all_environments: 'May 2027' },
    packages: pkgs(second.split(/^packages:/m)[1]), first_set: { packages: pkgs(first) }
  };
}
const data = loadData();

test('data file carries nine packages, both date sets, a verified date and a source', () => {
  assert.equal(data.packages.length, 9);
  assert.equal(data.verified, '2026-12-24');
  assert.match(data.source, /^https:\/\/experienceleague\.adobe\.com\//);
  assert.equal(data.dates.release_notes_2026_11.removal, '2027-03-31');
  assert.equal(data.dates.deprecation_page.sdk_removal, '2027-03-30');
  assert.equal(data.dates.deprecation_page.cloud_manager_pause, '2027-04-27');
  assert.equal(data.dates.deprecation_page.cloud_manager_fail, '2027-06-15');
  assert.equal(data.dates.deprecation_page.new_releases_removal, '2027-10-18');
});

const scanCases = [
  ['import line, second set', 'import org.apache.tika.Tika;', 'org.apache.tika', 'second'],
  ['sub-package matches by prefix', 'import com.day.cq.xss.ProtectionContext;', 'com.day.cq.xss', 'second'],
  ['first set (Guava)', 'import com.google.common.collect.Lists;', 'com.google.common', 'first'],
  ['dependency tree coordinate', '[INFO] +- org.apache.tika:tika-core:jar:1.28:compile', 'org.apache.tika', 'second'],
  ['pom coordinate', '<dependency><groupId>commons-fileupload</groupId><artifactId>commons-fileupload</artifactId></dependency>', 'org.apache.commons.fileupload', 'second'],
  ['guava coordinate', '[INFO] \\- com.google.guava:guava:jar:32.1.2-jre:compile', 'com.google.common', 'first'],
  ['bson coordinate', '<groupId>org.mongodb</groupId>\n<artifactId>bson</artifactId>', 'org.bson', 'second']
];
for (const [name, input, prefix, set] of scanCases) {
  test('scan: ' + name, () => {
    const hit = tool.scan(input, data).find((h) => h.prefix === prefix);
    assert.ok(hit, 'expected a hit for ' + prefix);
    assert.equal(hit.set, set);
  });
}

test('scan does not match lookalike package names', () => {
  assert.deepEqual(tool.scan('import org.bsonx.Foo;\nimport com.google.commonx.Y;\nimport my.org.apache.tika.Z;', data), []);
});

test('scan reports line numbers and ignores clean input', () => {
  const r = tool.scan('package a;\n\nimport org.bson.Document;', data);
  assert.deepEqual(r[0].lines, [3]);
  assert.deepEqual(tool.scan('import java.util.List;', data), []);
});

const versionCases = [
  ['25', 'info', /Java 25/], ['25\n', 'info', /recommends/], ['21', 'ok', /accepted/], ['17', 'ok', /accepted/], ['11', 'ok', /accepted/],
  ['8', 'error', /no longer supported/], ['jdk-21', 'error', /only the major version/], ['23', 'error', /25, 21, 17 or 11/], ['', 'info', /default JDK/]
];
for (const [input, level, re] of versionCases) {
  test('java-version file ' + JSON.stringify(input), () => {
    const r = tool.checkJavaVersionFile(input);
    assert.equal(r.level, level);
    assert.match(r.text, re);
  });
}

test('build settings: compiler release, toolchain and plugin versions', () => {
  const pom = '<properties><maven.compiler.release>21</maven.compiler.release><maven.compiler.source>11</maven.compiler.source></properties>' +
    '<plugin><artifactId>jacoco-maven-plugin</artifactId><version>0.8.12</version></plugin>' +
    '<plugin><artifactId>aemanalyser-maven-plugin</artifactId><version>1.6.16</version></plugin>' +
    '<toolchain><jdk><version>21</version></jdk></toolchain>';
  const r = tool.checkBuildSettings(pom);
  assert.ok(r.some((f) => f.level === 'ok' && /release is 21/.test(f.text)));
  assert.ok(r.some((f) => f.level === 'warn' && /source is 11/.test(f.text)));
  assert.ok(r.some((f) => f.level === 'warn' && /JaCoCo 0\.8\.12/.test(f.text)));
  assert.ok(r.some((f) => f.level === 'ok' && /aemanalyser/.test(f.text)));
  assert.ok(r.some((f) => /Toolchain JDK version 21/.test(f.text)));
});

test('version comparison', () => {
  assert.equal(tool.cmpVersion('0.8.14', '0.8.14'), 0);
  assert.equal(tool.cmpVersion('0.8.9', '0.8.14'), -1);
  assert.equal(tool.cmpVersion('1.6.16', '1.6.9'), 1);
});

test('timeline is ordered and marks past and upcoming against a fixed date', () => {
  const t = tool.timeline(data, '2026-12-24');
  assert.ok(t.length >= 8);
  for (let i = 1; i < t.length; i++) assert.ok(t[i].time >= t[i - 1].time);
  assert.equal(t.find((e) => /SDK supports/.test(e.label)).status, 'past');
  assert.equal(t.find((e) => /pauses/.test(e.label)).days, 124);
  assert.ok(t.some((e) => e.date === '30 Mar 2027') && t.some((e) => e.date === '31 Mar 2027'));
  assert.equal(tool.timeline(data, '2027-06-20').find((e) => /fails/.test(e.label)).status, 'past');
});

test('input over 200 KB is refused with a message; missing data throws', () => {
  assert.throws(() => tool.scan('a'.repeat(tool.MAX_INPUT + 1), data), /200 KB/);
  assert.throws(() => tool.checkBuildSettings('a'.repeat(tool.MAX_INPUT + 1)), /200 KB/);
  assert.throws(() => tool.checkJavaVersionFile('1'.repeat(tool.MAX_INPUT + 1)), /200 KB/);
  assert.throws(() => tool.scan('x', null), /Package data/);
  assert.doesNotThrow(() => tool.scan('a'.repeat(tool.MAX_INPUT), data));
});

test('analyse combines the parts and skips empty ones', () => {
  const r = tool.analyse({ text: 'import org.apache.tika.Tika;', javaVersion: '21' }, data, '2026-12-24');
  assert.equal(r.hits.length, 1);
  assert.equal(r.javaVersion.level, 'ok');
  const empty = tool.analyse({}, data, '2026-12-24');
  assert.deepEqual(empty.hits, []);
  assert.equal(empty.javaVersion, null);
});
