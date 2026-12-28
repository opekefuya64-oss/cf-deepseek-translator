import { antigravity } from './antigravity.mjs';
import { navigation } from './navigation.mjs';
import { lifecycle } from './lifecycle.mjs';
import { open, launch, problem } from './harness.mjs';
import assert from 'node:assert/strict';
const browser = await launch();
try {
  const { page, click, val, posts, close } = await open(browser, {
    values: {
      'cfds.uiTheme': 'apple',
      'cfds.translationStyle': 'emphasized',
      'cfds.ide.draft.v1': { [problem]: { code: 'print(7)', lang: '31' } },
    },
  });
  const theme = () => page.getAttribute('html', 'data-cfds-theme');
  assert.equal(await theme(), 'liquid');
  assert.equal(await page.getAttribute('html', 'data-cfds-bold'), '');
  assert.equal(await val('.toolbar .brand'), '双语题面');
  assert.equal(await val('.menu-list a'), '首页');
  assert.equal(
    await val('.submit-link', 'href'),
    'https://codeforces.com/problemset/submit?contestId=4&problemIndex=A#cfds-problem=%2Fproblemset%2Fproblem%2F4%2FA',
  );
  await click('.toolbar .primary');
  await page.waitForSelector('.cfds-full');
  assert.ok(await page.locator('.cfds-full math msup').count());
  assert.match(await val('.cfds-full'), /\$\$\$a\+b\$\$\$/);
  assert.equal(await page.evaluate(() => sent.some((i) => i.text.includes('3 4'))), false);
  await click('.cfds-sample-copy');
  assert.equal(await page.evaluate(() => copied), '3 4\n5 6');
  assert.equal(await page.evaluate(() => db['cfds.cache.v1'].length), 1);
  await click('.cfds-night-toggle');
  assert.equal(await page.getAttribute('html', 'data-cfds-night'), '');
  for (const id of ['antigravity', 'classic', 'liquid']) {
    await click('.config-btn');
    await click('input[value="' + id + '"]');
    assert.equal(await theme(), id === 'classic' ? null : id);
    await click('.buttons .primary');
    assert.equal(await page.evaluate(() => db['cfds.uiTheme']), id);
  }
  await click('.config-btn');
  await click('input[value="classic"]');
  await click('.buttons button:nth-child(2)');
  assert.equal(await theme(), 'liquid');
  for (let i = 0; i < 3; i++) {
    await click('.ide-btn');
    assert.equal(await val('.code-area', 'value'), i ? 'print(8)' : 'print(7)');
    if (!i) {
      await page.evaluate(() => {
        const el = find('.code-area');
        el.value = 'print(8)';
        el.dispatchEvent(new Event('input'));
        el.focus();
      });
      await page.keyboard.press('Control+s');
      const { x, y } = await page.evaluate(() => {
        const r = find('.splitter').getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + 30 };
      });
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 60, y);
      await page.mouse.up();
      assert.match(await page.evaluate(() => find('.left-pane').style.width), /%/);
      await click('.run-current');
      await page.waitForFunction(() => find('.verdict-chip.pass'));
      assert.deepEqual(
        posts.map((x) => x.action),
        ['submitSourceCode', 'getVerdict'],
      );
      assert.equal(posts[0].input, '3 4\n5 6');
    }
    await click('.topbar .top-right button:last-child');
    assert.equal(await val('.code-area'), undefined);
  }
  assert.equal(await page.evaluate(() => stats.luogu), 1);
  await close();
  const sub = await open(browser, {
    path: '/problemset/submit#cfds-problem=' + encodeURIComponent(problem),
    content:
      '<form action="/problemset/submit" method="post"><input name="submittedProblemCode"><select name="programTypeId"><option value="91">C++</option><option value="31">Python</option></select><textarea name="source"></textarea></form>',
    values: {
      'cfds.ide.transfer.v1': {
        target: 'submit',
        path: problem,
        code: 'print(7)',
        lang: '31',
        time: Date.now(),
      },
    },
  });
  assert.equal(await sub.val('input', 'value'), '4A');
  assert.equal(await sub.val('textarea', 'value'), 'print(7)');
  assert.equal(await sub.val('select', 'value'), '31');
  assert.equal(await sub.page.evaluate(() => db['cfds.ide.transfer.v1']), undefined);
  await sub.close();
  console.log('PASS problem, math, clipboard, themes, settings, IDE, runner, prefill');
  await lifecycle(browser);
  await navigation(browser);
  await antigravity(browser);
} finally {
  await browser.close();
}
