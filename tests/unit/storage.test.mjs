import { it, expect, vi } from 'vitest';
import { db } from '../fixtures/gm.mjs';
import { storage } from '../../src/core/storage';
import { model, savedKey, savedStyle } from '../../src/core/preferences';
import { readCache, cachePut } from '../../src/features/translation/cache';
import { writeIdeDraft, readIdeDraft } from '../../src/features/ide/drafts';
import { saveIdeTransfer, readIdeTransfer, clearIdeTransfer } from '../../src/features/submission/transfer';
import { cachedIdeLangs } from '../../src/platform/codeforces/language';
import { Features, Scope, pause } from '../../src/core/lifecycle';
it('keeps older preferences', () => {
  db.set('cfds.translationStyle', 'emphasized');
  db.set('cfds.model', 'deepseek-v4-pro');
  db.set('cfds.key', 'mock');
  expect(savedStyle()).toEqual({ bold: true, framed: true });
  expect(model()).toBe('deepseek-v4-pro');
  expect(savedKey()).toBe('mock');
  db.set('cfds.translationStyle', 'original');
  expect(savedStyle().bold).toBe(false);
  storage.delete('cfds.key');
  expect(savedKey()).toBe('');
});
it('keeps session and local distinct, ignores broken JSON', () => {
  storage.session.setItem('x', '{');
  storage.local.setItem('x', '{"a":1}');
  expect(storage.session.json('x')).toBeNull();
  expect(storage.local.json('x')).toEqual({ a: 1 });
  storage.session.removeItem('x');
  storage.local.removeItem('x');
});
it('translation cache uses size and count, no artificial TTL', () => {
  vi.useFakeTimers();
  db.set('cfds.cache.v1', 'bad');
  expect(readCache()).toEqual([]);
  for (let i = 0; i < 67; i++) cachePut('sig' + i, { p: 'a' });
  expect(readCache()).toHaveLength(64);
  cachePut('sig66', { p: 'other' });
  vi.advanceTimersByTime(365 * 86400000);
  expect(readCache()[0]).toEqual(['sig66', { p: 'other' }]);
  cachePut('unfit', { p: 'x'.repeat(350001) });
  expect(JSON.stringify(readCache()).length).toBeLessThanOrEqual(350000);
});
it('drafts are bounded per problem, newest wins', () => {
  vi.useFakeTimers();
  db.set('cfds.ide.draft.v1', []);
  for (let i = 0; i <= 100; i++) {
    vi.advanceTimersByTime(3);
    writeIdeDraft('/' + i, { lang: '31', code: 'pass' });
  }
  expect(readIdeDraft('/0')).toBeNull();
  expect(readIdeDraft('/100').code).toBe('pass');
  expect(Object.keys(db.get('cfds.ide.draft.v1'))).toHaveLength(100);
});
it('failed writes keep previous data', () => {
  writeIdeDraft('/4', { lang: '31', code: 'old' });
  vi.stubGlobal('GM_setValue', () => {
    throw Error('quota');
  });
  expect(writeIdeDraft('/4', { lang: '31', code: 'new' })).toBe(false);
  expect(readIdeDraft('/4').code).toBe('old');
  expect(() => cachePut('sig', {})).not.toThrow();
});
it('one-shot target, path and 15-minute boundary', () => {
  vi.useFakeTimers();
  saveIdeTransfer({ path: '/4', target: 'submit', code: 'x', lang: '31' });
  expect(readIdeTransfer('customtest', null)).toBeNull();
  expect(readIdeTransfer('submit', '/5')).toBeNull();
  clearIdeTransfer('customtest');
  vi.advanceTimersByTime(900000);
  expect(readIdeTransfer('submit', '/4').code).toBe('x');
  vi.advanceTimersByTime(1);
  expect(readIdeTransfer('submit', '/4')).toBeNull();
});
it('preserves a newer transfer while an older form is still loading', () => {
  vi.useFakeTimers();
  saveIdeTransfer({ path: '/A', target: 'submit', code: 'abc', lang: '31' });
  const older = readIdeTransfer('submit', '/A');
  saveIdeTransfer({ path: '/B', target: 'submit', code: 'xyz', lang: '31' });
  clearIdeTransfer('submit', older);
  expect(readIdeTransfer('submit', '/B').code).toBe('xyz');
});
it('never overwrites a draft collection when storage read fails', () => {
  const write = vi.fn();
  vi.stubGlobal('GM_getValue', () => {
    throw Error('read failed');
  });
  vi.stubGlobal('GM_setValue', write);
  expect(writeIdeDraft('/4', { code: 'test', lang: '31' })).toBe(false);
  expect(write).not.toHaveBeenCalled();
});
it('language expiry', () => {
  vi.useFakeTimers();
  db.set('cfds.ide.langs.v1', { time: Date.now(), items: [{ id: '31', name: 'Python' }] });
  expect(cachedIdeLangs()).toHaveLength(1);
  vi.advanceTimersByTime(86400000);
  expect(cachedIdeLangs()).toBeNull();
});
it('isolates failed feature and disposes once', () => {
  const app = new Features(),
    cleanup = vi.fn(),
    init = vi.fn((s) => s.defer(cleanup));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  app.mount('broken', () => {
    throw Error('fixture');
  });
  app.mount('hidden', init, false);
  app.mount('test', init);
  app.mount('test', init);
  app.stop('test');
  app.dispose();
  expect(init).toHaveBeenCalledTimes(1);
  expect(cleanup).toHaveBeenCalledTimes(1);
});
it('poll cancellation and successful timer cleanup', async () => {
  vi.useFakeTimers();
  const life = new Scope();
  const done = pause(450, life.signal);
  await vi.advanceTimersByTimeAsync(450);
  await done;
  const stopped = pause(700, life.signal);
  life.dispose();
  await expect(stopped).rejects.toMatchObject({ name: 'AbortError' });
  expect(vi.getTimerCount()).toBe(0);
});
