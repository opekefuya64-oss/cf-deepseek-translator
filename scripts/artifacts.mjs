import fs from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
export const read = (p) => fs.readFileSync(p, 'utf8');
export const options = JSON.parse(read('scripts/options.json'));
export const version = JSON.parse(read('package.json')).version;
export const header = read('src/metadata.txt').replace('{{VERSION}}', version).trimEnd();
export const script = 'cf-deepseek-translator.user.js',
  zip = 'CF-DeepSeek.zip';
export const name = options.meta.name;
export const sounds = JSON.parse(read('src/assets/sounds/hashes.json'));
export function validateAssets(bundle) {
  for (const [file, digest] of Object.entries(sounds)) {
    const bytes = fs.readFileSync('src/assets/sounds/' + file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, file);
    if (bundle)
      assert.ok(
        bundle.includes(
          'data:audio/' + (file.endsWith('.wav') ? 'wav' : 'mpeg') + ';base64,' + bytes.toString('base64'),
        ),
        file,
      );
  }
}
export function publish(file, data) {
  fs.mkdirSync('dist', { recursive: true });
  fs.writeFileSync('dist/' + file, data);
  fs.writeFileSync(file, data);
}
