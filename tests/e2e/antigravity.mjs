import assert from 'node:assert/strict';
import { open, problem, statement } from './harness.mjs';

export async function antigravity(browser) {
  const values = {
    'cfds.uiTheme': 'antigravity',
    'cfds.ide.draft.v1': { [problem]: { code: 'print(7)', lang: '31' } },
  };
  const mathFrame =
    '<span class="MathJax_Preview"></span><span class="MathJax"><nobr aria-hidden="true">visible-x</nobr><span class="MJX_Assistive_MathML"><math><msup><mi>x</mi><mn>2</mn></msup></math></span></span><script type="math/tex">x^2</script>';
  const original = statement.replace(
    'Given',
    () => mathFrame + '<span class="MathJax"><nobr>fallback-y</nobr></span> Given',
  );
  const probe = await open(browser, { values, content: original, luoguStatus: 418 });
  const lp = probe.page;
  await lp.waitForFunction(() => !!find('.luogu-fallback'));
  assert.equal(await probe.val('.luogu-fallback a', 'href'), 'https://www.luogu.com.cn/problem/CF4A');
  assert.match(await probe.val('.luogu-fallback button', 'title'), /418/);
  assert.equal(await lp.evaluate(() => db['cfds.luogu.v1']), undefined);
  await lp.evaluate(() => {
    window.luoguStatus = 404;
  });
  await probe.click('.luogu-fallback button');
  await lp.waitForFunction(() => !!find('.luogu-btn.missing'));
  assert.equal(await lp.evaluate(() => stats.luogu), 2);
  await probe.click('.ide-btn');
  const verify = await lp.evaluate(() => {
    const pane = find('.statement-scroll');
    return [
      pane.querySelectorAll('math msup').length,
      pane.querySelectorAll('.MJX_Assistive_MathML,script').length,
      pane.textContent.includes('visible-x'),
      pane.textContent.includes('fallback-y'),
      document.querySelectorAll('.problem-statement .MJX_Assistive_MathML').length,
    ];
  });
  assert.deepEqual(verify, [2, 0, false, true, 1]);
  await lp.evaluate(() => {
    const p = document.createElement('p');
    p.innerHTML =
      '<span class="MathJax"><nobr>late-z</nobr><span class="MJX_Assistive_MathML"><math><mi>z</mi></math></span></span><script type="math/tex">z</script>';
    document.querySelector('.problem-statement').append(p);
  });
  await lp.waitForFunction(() => find('.statement-scroll').querySelectorAll('math').length === 3);
  assert.equal(await lp.evaluate(() => find('.statement-scroll').textContent.includes('late-z')), false);
  await probe.click('[data-exit]');
  await probe.click('.cfds-night-toggle');
  await lp.evaluate(() => {
    const page = document.querySelector('#pageContent');
    const menu = document.querySelector('.second-level-menu');
    const style = document.createElement('style');
    style.textContent =
      '.second-level-menu{position:absolute;top:-12px;left:7px}.second-level-menu-list{overflow:hidden;height:29px}.second-level-menu-list li a{float:left;top:1px;margin:auto 8px}.content-with-sidebar{margin-right:308px}';
    document.head.append(style);
    const shell = document.createElement('div');
    const side = document.createElement('div');
    side.id = 'sidebar';
    side.innerHTML = '<div class="sidebox roundbox"><div class="caption">Practice</div></div>';
    page.before(shell);
    shell.append(side, page);
    page.classList.add('content-with-sidebar');
    page.prepend(menu);
    menu.querySelector('li').className = 'current selectedLava';
    const lava = document.createElement('li');
    lava.className = 'backLava';
    menu.querySelector('ul').prepend(lava);
  });
  for (const width of [1366, 820, 390]) {
    await lp.setViewportSize({ width, height: 820 });
    const layout = await lp.evaluate(() => {
      const menu = document.querySelector('.second-level-menu');
      const selected = menu.querySelector('.selectedLava a');
      const side = document.querySelector('#sidebar');
      return [
        getComputedStyle(menu).backgroundColor,
        getComputedStyle(menu.querySelector('ul')).backgroundColor,
        getComputedStyle(selected).backgroundColor,
        getComputedStyle(menu.querySelector('.backLava')).visibility,
        menu.getBoundingClientRect().bottom <=
          document.querySelector('[data-cfds-ag=problem]').getBoundingClientRect().top + 1,
        innerWidth > 980 ||
          side.getBoundingClientRect().top >=
            document.querySelector('#pageContent').getBoundingClientRect().bottom - 1,
      ];
    });
    assert.deepEqual(layout, [
      'rgba(0, 0, 0, 0)',
      'rgba(0, 0, 0, 0)',
      'rgb(39, 61, 96)',
      'hidden',
      true,
      true,
    ]);
  }
  await probe.close();
  console.log('PASS MathJax v2 single rendering, original preserved, Luogu 418 link and manual retry');
  const { page, click, val, close } = await open(browser, {
    values,
    content: statement.replace(
      '</div>\n<p>Given',
      () => '</div>\n' + '<p>1234</p>'.repeat(180) + '<p>Given',
    ),
  });
  const preview = (id) => click('input[value="' + id + '"]');
  const phase = (state) => page.waitForFunction((state) => find('.toolbar').dataset.phase === state, state);
  const isClosed = () => page.waitForFunction(() => !find('dialog'));
  await page.evaluate(() => scrollTo(0, 1300));
  await page.waitForSelector('[data-cfds-ag=problem][data-pinned]');
  assert.ok(await page.evaluate(() => Math.abs(find('.toolbar').getBoundingClientRect().top - 8) < 1));
  await page.evaluate(() => {
    scrollTo(0, 0);
    window.delay = 1200;
  });
  await click('.ide-btn');
  await click('.translate-now');
  await phase('busy');
  await page.waitForFunction(() => find('.cancel-translation').offsetWidth > 0);
  await click('.cancel-translation');
  await phase('cancelled');
  await page.waitForFunction(() => find('.translation-feedback').textContent.includes('取消'));
  await click('[data-exit]');
  await click('.toolbar .primary');
  await phase('busy');
  await click('.toolbar [data-cancel]');
  await phase('cancelled');
  assert.equal(await page.evaluate(() => stats.aborts), 2);
  await page.evaluate(() => {
    window.delay = 0;
    const original = GM_xmlhttpRequest;
    window.GM_xmlhttpRequest = (o) => {
      window.GM_xmlhttpRequest = original;
      queueMicrotask(() => o.onload({ status: 503 }));
      return { abort() {} };
    };
  });
  await click('.toolbar .primary');
  await phase('error');
  assert.match(await val('.status'), /503/);
  await click('.toolbar .primary');
  await phase('success');
  await click('[data-copy="复制译文"]');
  assert.equal(await val('[data-copied]'), '已复制');
  await click('.toolbar .primary');
  assert.ok(await val('.cfds-full', 'hidden'));
  await click('.toolbar .primary');
  assert.ok(!(await val('.cfds-full', 'hidden')));
  await click('.cfds-night-toggle');
  const baseline = await page.evaluate(() => stats.active);
  await page.evaluate(() => {
    const draw = CanvasRenderingContext2D.prototype.clearRect;
    window.framesPainted = 0;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.closest('.ag-brand')) framesPainted++;
      return draw.apply(this, args);
    };
    find('.config-btn').focus();
  });
  await click('.config-btn');
  await page.waitForFunction(() => framesPainted > 0);
  assert.equal(await page.evaluate(() => find('form').querySelectorAll('.ag-demo').length), 4);
  await page.evaluate(() => (window.particleCanvas = find('.ag-brand canvas')));
  await page.waitForTimeout(1900);
  const settled = await page.evaluate(() => framesPainted);
  await page.waitForTimeout(140);
  assert.equal(await page.evaluate(() => framesPainted), settled);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    find('.ag-brand canvas').dispatchEvent(new PointerEvent('pointermove'));
  });
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => framesPainted), settled);
  assert.equal(await page.locator('[data-cfds-ag=settings][data-paused]').count(), 1);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await preview('legacy');
  assert.deepEqual(
    await page.evaluate(() => [
      particleCanvas.width,
      particleCanvas.height,
      !!find('.ag-brand'),
      document.querySelectorAll('[data-cfds-ag]').length,
    ]),
    [0, 0, false, 0],
  );
  for (const id of ['classic', 'liquid', 'antigravity', 'legacy', 'antigravity']) await preview(id);
  assert.equal(await page.evaluate(() => db['cfds.uiTheme']), 'antigravity');
  await page.keyboard.press('Escape');
  await isClosed();
  assert.ok(
    await page.evaluate(() => find('.config-btn').getRootNode().activeElement === find('.config-btn')),
  );
  assert.equal(await page.evaluate(() => stats.active), baseline);
  await click('.config-btn');
  await page.evaluate(() => {
    find('.ag-close').click();
    find('dialog')
      ?.getAnimations()
      .forEach((a) => a.pause());
  });
  await isClosed();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await click('.config-btn');
  assert.equal(await page.evaluate(() => find('dialog').getAnimations({ subtree: true }).length), 0);
  await click('[data-id=model]');
  await page.evaluate(() => (find('#cfds-key').value = 'invalid'));
  await click('[data-id=look]');
  await click('.buttons .primary');
  assert.equal(await page.evaluate(() => find('form').dataset.agSection), 'model');
  await click('.ag-close');
  await isClosed();
  await click('.ide-btn');
  assert.equal(
    await page.evaluate(() =>
      find('.code-area').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, cancelable: true }),
      ),
    ),
    true,
  );
  await page.evaluate(() => find('.splitter').focus());
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(() => find('.left-pane').style.width), '46%');
  await click('[data-switch]');
  assert.ok(await val('.statement-scroll .problem-statement'));
  for (const [state, reply] of [
    ['fail', { output: 'wrong' }],
    ['ce', { compilationError: 'error' }],
    ['re', { output: 'Runtime error' }],
    ['tle', { output: 'Time limit exceeded' }],
    ['pass', { output: '7\n11' }],
  ]) {
    await page.route('**/data/customtest', (r) =>
      r.fulfill({
        json: r.request().postData().includes('submitSourceCode') ? { customTestSubmitId: 42 } : reply,
      }),
    );
    await click('.run-current');
    await page.waitForFunction(() => find('.verdict-chip.running'));
    await page.waitForFunction((state) => find('.verdict-chip.' + state), state);
    assert.doesNotMatch(await val('.verdict-chip'), /AC|Accepted/);
    await page.unroute('**/data/customtest');
  }
  await click('[data-exit]');
  await click('.config-btn');
  await preview('legacy');
  await click('.buttons .primary');
  assert.equal(await page.evaluate(() => db['cfds.uiTheme']), 'legacy');
  await click('.config-btn');
  await preview('antigravity');
  await click('.ag-close');
  await isClosed();
  assert.equal(await page.getAttribute('html', 'data-cfds-theme'), 'legacy');
  assert.equal(await page.locator('[data-cfds-ag]').count(), 0);
  await close();
  const translated = await open(browser, { values });
  await translated.click('.ide-btn');
  await translated.click('.translate-now');
  await translated.page.waitForFunction(() => find('.statement-scroll .cfds-full'));
  assert.equal(await translated.page.evaluate(() => stats.translations), 1);
  await translated.close();
  const dynamic = await open(browser, { values, path: '/blog/entry/123', content: '<main></main>' });
  await dynamic.page.evaluate(() => {
    document.querySelector('main').innerHTML =
      '<div class="topic"><div class="title">Test</div><div class="content">Hello world.</div></div><div class="comments"><div class="comment-content">Nice work</div></div>';
  });
  await dynamic.page.waitForSelector('[data-cfds-ag=blog]');
  await dynamic.click('.cfds-comment-launch');
  await dynamic.page.waitForSelector('[data-cfds-ag=comment]');
  await dynamic.page.evaluate(() => document.querySelector('main').remove());
  await dynamic.page.waitForFunction(() => !document.querySelector('[data-cfds-ag]'));
  await dynamic.close();
  console.log(
    'PASS Antigravity sticky toolbar, cancel/error/retry, settings, focus, cleanup, motion, IDE results and dynamic posts',
  );
}
