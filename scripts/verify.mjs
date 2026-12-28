import { unzipSync, strFromU8 } from 'fflate';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';
import { header, name, script, zip, options, validateAssets, read } from './artifacts.mjs';
const output = read(script);
new Script(output);
assert.ok(output.startsWith(header + '\n'));
assert.match(header, /^\/\/ @version\s+\d+\.\d+\.\d+$/m);
assert.deepEqual(Object.keys(JSON.parse(read('package.json')).dependencies ?? {}), []);
assert.equal(output.split('// ==UserScript==').length, 2);
assert.doesNotMatch(output, /\bimport\s*\(|\bsk-[A-Za-z0-9_-]{15,}/);
validateAssets(output);
const fields = (k) =>
  header
    .split('\n')
    .filter((l) => l.startsWith('// @' + k + ' '))
    .map((l) => l.split(/\s+/).slice(2).join(' '));
assert.deepEqual(fields('name'), [name]);
assert.deepEqual(fields('namespace'), ['local.cf.bilingual.deepseek']);
assert.deepEqual(fields('grant'), [
  'GM_getValue',
  'GM_setValue',
  'GM_deleteValue',
  'GM_registerMenuCommand',
  'GM.setClipboard',
  'GM_xmlhttpRequest',
]);
assert.deepEqual(fields('match'), options.options.override.orig_matches);
assert.deepEqual(fields('connect'), options.options.override.orig_connects);
for (const [k, v] of Object.entries({
  'run-at': 'document-start',
  sandbox: 'DOM',
  downloadURL: 'none',
  updateURL: 'none',
}))
  assert.deepEqual(fields(k), [v]);
assert.ok(header.includes('// @noframes\n'));
assert.equal(options.options.check_for_updates, false);
assert.ok(read('README.md').includes(options.meta.file_url));
for (const file of [zip, script]) assert.ok(readFileSync(file).equals(readFileSync('dist/' + file)));
const entries = unzipSync(readFileSync(zip));
assert.equal(Object.keys(entries).length, 3);
const entry = (ext) => strFromU8(entries[name + '.' + ext]);
assert.ok(entry('user.js') === output);
assert.deepEqual(JSON.parse(entry('options.json')), options);
assert.deepEqual(JSON.parse(entry('storage.json')), { ts: 0, data: {} });
console.log('PASS metadata, syntax, resources, standalone file, import ZIP and empty storage');
