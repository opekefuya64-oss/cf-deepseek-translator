import { describe, it, expect, vi } from 'vitest';
import { problemContext, submitUrl } from '../../src/platform/codeforces/routes';
import { parseLuoguPayload, luoguProblemId } from '../../src/platform/luogu/parser';
import { getLuoguCached, putLuoguCache } from '../../src/platform/luogu/cache';
import { fetchLuoguStatus } from '../../src/platform/luogu/api';
import templates from '../fixtures/templates.json';
import { IDE_TEMPLATES, ideLangFamily } from '../../src/features/ide/templates';
import { extractProblemSamples, compareSampleOutput } from '../../src/features/ide/samples';
import { localizeControl } from '../../src/features/localization/index';
import { readFileSync } from 'node:fs';
import ref from '../fixtures/reference.json';
import { db } from '../fixtures/gm.mjs';
it('preserves all five IDE templates including blank-line indentation', () => {
  expect(IDE_TEMPLATES).toEqual(templates);
});
describe('1.14.1 paths', () => {
  it.each(ref.routes)('$path', ({ path, problem, pid }) => {
    const value = problemContext(path);
    expect(value).toEqual(problem);
    expect(luoguProblemId(value)).toEqual(pid);
    if (value) {
      const url = new URL(submitUrl(value, 'https://codeforc.es'));
      expect(url.pathname).toBe(value.scope + '/submit');
      expect(new URLSearchParams(url.hash.slice(1)).get('cfds-problem')).toBe(path);
      expect(url.searchParams.get(value.archive ? 'problemIndex' : 'submittedProblemIndex')).toBe(
        value.index,
      );
    }
  });
  it.each([null, {}, '/contest/a/problem/A', '/gym/42/problem/', '/problemset/problem/1/A/b'])(
    'invalid %s',
    (p) => expect(problemContext(p)).toBeNull(),
  );
});
it('Luogu supports both payloads and mismatches', () => {
  const data = { problem: { pid: 'cf4a', contenu: { locale: 'zh-CN', description: '说明' } } };
  expect(parseLuoguPayload('CF4A', { status: 200, data }).hasZh).toBe(true);
  data.problem.contenu.description = ' ';
  expect(parseLuoguPayload('CF4A', { status: 200, data }).hasZh).toBe(false);
  expect(
    parseLuoguPayload('CF4A', {
      status: 200,
      data: { ...data, translations: { 'zh-CN': { hint: '提示' } } },
    }).hasZh,
  ).toBe(true);
  expect(() => parseLuoguPayload('CF1B', { status: 200, data })).toThrow();
  expect(() => parseLuoguPayload('CF4A', { status: 418, template: 'error' })).toThrow();
  expect(parseLuoguPayload('CF4A', { status: 404 }).exists).toBe(false);
});
it.each([
  [false, false, 12],
  [true, false, 24],
  [true, true, 168],
])('TTL for %s %s is %i hours', (exists, hasZh, h) => {
  vi.useFakeTimers();
  const entry = { exists, hasZh };
  db.set('cfds.luogu.v1', [null, ['CF4A', { exists, at: NaN }]]);
  expect(getLuoguCached('CF4A')).toBeNull();
  putLuoguCache('CF4A', entry);
  vi.advanceTimersByTime(h * 3600000 - 1);
  expect(getLuoguCached('CF4A')).toEqual(entry);
  vi.advanceTimersByTime(1);
  expect(getLuoguCached('CF4A')).toBeNull();
});
it('deduplicates in-flight requests without retaining the completed promise', async () => {
  const request = vi.fn((o) => {
    expect(o.anonymous).toBe(true);
    queueMicrotask(() => o.onload({ status: 404 }));
  });
  vi.stubGlobal('GM_xmlhttpRequest', request);
  await Promise.all([fetchLuoguStatus('CF4A'), fetchLuoguStatus('CF4A')]);
  expect(request).toHaveBeenCalledTimes(1);
  await fetchLuoguStatus('CF4A');
  expect(request).toHaveBeenCalledTimes(2);
});
it('matches original sample extraction and preserves blank lines', () => {
  document.body.innerHTML = readFileSync('tests/fixtures/problem.html', 'utf8');
  expect(extractProblemSamples(document.body)).toEqual(ref.samples);
  document.querySelector('.input pre').innerHTML = '1<br><br> 2';
  document.querySelector('.output').remove();
  expect(extractProblemSamples(document.body)[0]).toMatchObject({ input: '1\n\n 2', expected: '' });
});
it.each([
  ['1  \r\n', '1', 'pass'],
  [' 1', '1', 'fail'],
  ['0', '  ', 'done'],
  ['1\n\n2', '1\n2', 'fail'],
])('comparison %j', (a, b, result) => expect(compareSampleOutput(a, b)).toBe(result));
it('template family', () =>
  expect(['G++', 'PyPy', 'GCC C11', 'Java 21', 'Rust'].map(ideLangFamily)).toEqual([
    'cpp',
    'py',
    'c',
    'java',
    'rust',
  ]));
it('distinguishes registrations and preserves named submissions', () => {
  document.body.innerHTML =
    '<a href="/contestRegistration/4">Register</a><div class="lang-chooser"><a href="/register">Register</a></div><input type="submit" name="cmd" value="Submit">';
  document.querySelectorAll('a,input').forEach(localizeControl);
  expect([...document.links].map((x) => x.textContent)).toEqual(['报名', '注册']);
  expect(document.querySelector('input').value).toBe('Submit');
});
