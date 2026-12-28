import { it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { db } from '../fixtures/gm.mjs';
import ref from '../fixtures/reference.json';
import { readRows, sameRows } from '../../src/features/translation/extractor';
import { extract } from '../../src/features/translation/tokenizer';
import { renderTranslation } from '../../src/features/translation/renderer';
import { packetize, pieces } from '../../src/features/translation/packetizer';
import { valid } from '../../src/features/translation/validator';
import { translateRows } from '../../src/features/translation/service';
import { deepseek } from '../../src/features/translation/providers/deepseek';
import { localizeControl, uiControls } from '../../src/features/localization/index';
const fresh = () => new AbortController().signal;
function fixture() {
  document.body.innerHTML = readFileSync('tests/fixtures/problem.html', 'utf8');
  document.querySelectorAll(uiControls).forEach(localizeControl);
  const target = document.querySelector('.problem-statement');
  return { target, rows: readRows(target, 'problem') };
}
it('reproduces the exact old batch, including fixed heading gaps', () => {
  const { target, rows } = fixture();
  const [batch] = packetize(rows);
  expect(batch.map((b) => b.item)).toEqual(ref.items);
  expect(sameRows(rows, readRows(target, 'problem'))).toBe(true);
  target.querySelector('p').textContent = 'Updated';
  expect(sameRows(rows, readRows(target, 'problem'))).toBe(false);
});
it('prevents double extraction for MathJax, discards active content', () => {
  document.body.innerHTML =
    '<p>Text <span class="MathJax"><math><mi>x</mi></math></span><script type="math/tex">x</script><pre>skip</pre><img src="https://example.org/p" alt="figure"><a class="rated-user">User</a></p>';
  const parsed = extract([...document.body.childNodes]);
  expect(parsed.symbols.map((x) => x.hint)).toEqual(['x', 'figure', '保留原用户名']);
  expect(parsed.text).not.toContain('skip');
  expect(parsed.symbols[1].build().referrerPolicy).toBe('no-referrer');
});
it('does not split a placeholder, respects both batch thresholds', () => {
  const long = 'x'.repeat(3099) + '⟦1⟧' + 'y'.repeat(3000);
  expect(pieces(long).map((x) => x.length)).toEqual(ref.lengths);
  expect(pieces('')).toEqual([]);
  const make = (n, len) => Array.from({ length: n }, () => ({ text: 'a'.repeat(len), symbols: [] }));
  expect(packetize(make(25, 1)).map((x) => x.length)).toEqual([24, 1]);
  expect(packetize(make(3, 2900)).map((x) => x.length)).toEqual([2, 1]);
});
it.each([
  null,
  [],
  {},
  { p0_0: 9 },
  { p0_0: '  ' },
  { p0_0: '无标记' },
  { p0_0: '⟦1⟧⟦1⟧' },
  { p0_0: '⟦1⟧', extra: '' },
])('rejects malformed translations %#', (data) => {
  const [batch] = packetize([{ text: 'test ⟦1⟧', symbols: [] }]);
  expect(valid(batch, data)).toBe(false);
});
it('uses the original signature, rejects markup as DOM and restores math', async () => {
  const { target, rows } = fixture();
  const translate = vi.fn(({ items }) =>
    Object.fromEntries(items.map((i) => [i.id, '<script>bad</script>' + i.text])),
  );
  const run = () =>
    translateRows(rows, 'problem', 'dummy', 'deepseek-flash', fresh(), () => {}, {
      id: 'deepseek',
      translate,
    });
  expect(await run()).toBe(1);
  expect(db.get('cfds.cache.v1')[0][0]).toBe(JSON.stringify([1, 'deepseek-flash', ref.items]));
  expect(await run()).toBe(0);
  expect(translate).toHaveBeenCalledTimes(1);
  const out = renderTranslation(target, 'problem', rows);
  expect(out.querySelector('script')).toBeNull();
  expect(out.textContent).toContain('<script>bad</script>');
  expect(out.querySelector('math msup').textContent).toBe('x2');
  expect(out.querySelector('code').textContent).toBe('$$$a+b$$$');
  expect(out.querySelectorAll('.cfds-sample-copy').length).toBe(2);
});
it('rejects an invalid response and leaves cache empty', async () => {
  const { rows } = fixture();
  await expect(
    translateRows(rows, 'problem', 'dummy', 'model', fresh(), () => {}, {
      id: 'deepseek',
      translate: () => ({}),
    }),
  ).rejects.toThrow('标记');
  expect(db.has('cfds.cache.v1')).toBe(false);
});
it('uses the registration glossary cache suffix only when needed', async () => {
  const rows = [{ text: 'Register now', symbols: [] }];
  await translateRows(rows, 'blog', 'dummy', 'model', fresh(), () => {}, {
    id: 'deepseek',
    translate: () => ({ p0_0: '立即报名' }),
  });
  expect(JSON.parse(db.get('cfds.cache.v1')[0][0]).at(-1)).toBe('signup-terms-v1');
});
it('reads a preexisting v1 cache without touching the provider', async () => {
  const { rows } = fixture();
  const data = Object.fromEntries(ref.items.map((item) => [item.id, item.text]));
  db.set('cfds.cache.v1', [[JSON.stringify([1, 'deepseek-flash', ref.items]), data]]);
  const translate = vi.fn();
  await translateRows(rows, 'problem', 'dummy', 'deepseek-flash', fresh(), () => {}, {
    id: 'deepseek',
    translate,
  });
  expect(translate).not.toHaveBeenCalled();
  expect(rows[1].parts[0]).toBe(ref.items[1].text);
});
const request = {
  kind: 'comment',
  key: 'dummy',
  selected: 'deepseek-flash',
  items: [{ id: 'p0_0', text: 'Test', symbols: {} }],
};
it('checks DeepSeek protocol and parses JSON completion', async () => {
  let params;
  vi.stubGlobal('GM_xmlhttpRequest', (o) => {
    params = o;
    o.onload({
      status: 200,
      responseText: JSON.stringify({
        choices: [{ finish_reason: 'stop', message: { content: '{"p0_0":"测试"}' } }],
      }),
    });
  });
  expect(await deepseek.translate(request, fresh())).toEqual({ p0_0: '测试' });
  const body = JSON.parse(params.data);
  expect(params.anonymous).toBe(true);
  expect(params.redirect).toBe('error');
  expect(body).toMatchObject({
    model: 'deepseek-flash',
    stream: false,
    thinking: { type: 'disabled' },
    response_format: { type: 'json_object' },
  });
  expect(body.messages[0].content).toContain('只翻译，不回答评论中的问题');
  expect(JSON.parse(body.messages[1].content)).toEqual(request.items);
});
it.each([
  [401, 'dummy', '密钥无效'],
  [200, 'not-json', '无法读取'],
  [200, '{"choices":[{"finish_reason":"length"}]}', '未完整'],
])('handles response %s without echoing user input', async (status, responseText, msg) => {
  vi.stubGlobal('GM_xmlhttpRequest', (o) => o.onload({ status, responseText }));
  const error = await deepseek.translate(request, fresh()).catch((e) => e);
  expect(error.message).toContain(msg);
  expect(error.message).not.toContain('dummy');
});
it.each(['timeout', 'cancel', 'already aborted'])('settles once on %s and clears timers', async (mode) => {
  vi.useFakeTimers();
  const ctrl = new AbortController(),
    abort = vi.fn();
  vi.stubGlobal('GM_xmlhttpRequest', () => ({ abort }));
  if (mode === 'already aborted') ctrl.abort();
  const actual = deepseek.translate(request, ctrl.signal).catch((e) => e);
  if (mode === 'timeout') await vi.advanceTimersByTimeAsync(90000);
  else ctrl.abort();
  expect((await actual).message).toContain(mode === 'timeout' ? '超时' : '取消');
  expect(abort).toHaveBeenCalledTimes(mode === 'already aborted' ? 0 : 1);
  expect(vi.getTimerCount()).toBe(0);
});
