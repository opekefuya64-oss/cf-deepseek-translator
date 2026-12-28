import { it, expect, vi } from 'vitest';
import { db } from '../fixtures/gm.mjs';
import { ThemeManager } from '../../src/themes/manager';
import { runSample } from '../../src/features/ide/runner';
import { finalVerdict } from '../../src/platform/codeforces/verdict';
import { nightSurfaceRepair } from '../../src/themes/night/repair';
it('restores apple, holds preview in memory, remounts one surface and tears down', () => {
  const mount = vi.fn(),
    deactivate = vi.fn(),
    unmount = vi.fn();
  const manager = new ThemeManager()
    .register({ id: 'classic', name: '经典' })
    .register({ id: 'liquid', name: 'Liquid Glass', mount, deactivate, unmount });
  db.set('cfds.uiTheme', 'apple');
  db.set('cfds.nightMode', true);
  manager.early();
  expect(document.documentElement.dataset.cfdsTheme).toBe('liquid');
  const el = document.createElement('div');
  document.body.append(el);
  manager.mount(el, 'problem');
  manager.mount(el, 'problem');
  expect(mount).toHaveBeenCalledTimes(1);
  manager.preview('classic');
  expect(deactivate).toHaveBeenCalledOnce();
  expect(document.documentElement.hasAttribute('data-cfds-night')).toBe(true);
  expect(db.get('cfds.uiTheme')).toBe('apple');
  manager.restore();
  expect(mount).toHaveBeenCalledTimes(2);
  el.remove();
  manager.reconcile([{ removedNodes: [el] }]);
  expect(unmount).toHaveBeenCalledTimes(2);
  manager.persist('classic');
  manager.dispose();
  expect(db.get('cfds.uiTheme')).toBe('classic');
});
it('repairs dynamic surfaces without replacing inline styles', async () => {
  vi.useFakeTimers();
  const repair = nightSurfaceRepair(() => undefined);
  repair(true);
  const el = document.createElement('p');
  el.style.backgroundColor = 'white';
  document.body.append(el);
  await Promise.resolve();
  await vi.advanceTimersByTimeAsync(70);
  expect(el.hasAttribute('data-cfds-night-surface')).toBe(true);
  repair(false);
  expect(el.style.backgroundColor).toBe('white');
  expect(el.hasAttribute('data-cfds-night-surface')).toBe(false);
});
it.each([
  ['Accepted', 'ac'],
  ['Wrong answer on test 1', 'other'],
  ['Running', null],
  ['Pretests passed', null],
  ['Compilation error', 'other'],
  ['Принято', 'ac'],
])('verdict %s', (text, expected) => {
  const cell = document.createElement('td');
  cell.innerText = text;
  cell.setAttribute('data-verdict', 'OK');
  expect(finalVerdict(cell)).toBe(expected);
});
it('does not run when not logged in', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  expect(
    (await runSample('x', { input: '', expected: '' }, '31', new AbortController().signal, () => {}))
      .status,
  ).toBe('verify');
  expect(fetch).not.toHaveBeenCalled();
});
it.each([
  ['OK\n', 'pass'],
  ['no', 'fail'],
  ['Time limit exceeded', 'tle'],
  ['Runtime error', 're'],
])('runner handles %j', async (output, expected) => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div class="csrf-token" data-csrf="fixture"></div>';
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ customTestSubmitId: 2 }))
    .mockResolvedValueOnce(Response.json({ output }));
  vi.stubGlobal('fetch', fetch);
  const result = runSample(
    'text',
    { input: 'case', expected: 'OK' },
    '31',
    new AbortController().signal,
    () => {},
  );
  await vi.advanceTimersByTimeAsync(450);
  expect((await result).status).toBe(expected);
  expect(fetch).toHaveBeenCalledTimes(2);
});
