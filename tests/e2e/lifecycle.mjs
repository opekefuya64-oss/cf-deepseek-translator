import assert from 'node:assert/strict';
import { open, archive, problem } from './harness.mjs';

export async function lifecycle(browser) {
  const { page, click, close, val, posts } = await open(browser, { values: { 'cfds.uiTheme': 'liquid' } });
  await page.waitForFunction(() => stats.luogu === 1);
  await page.waitForTimeout(150);
  const active = await page.evaluate(() => stats.active);
  const exit = '.topbar .top-right button:last-child';
  const cancel = '.buttons button:nth-child(2)';
  const preview = async (id) => click('input[value="' + id + '"]');
  for (let i = 0; i < 10; i++) {
    await click('.config-btn');
    await preview('classic');
    await preview('antigravity');
    await preview('liquid');
    await click(cancel);
    await click('.ide-btn');
    assert.equal(await page.evaluate(() => stats.keys), 1);
    await click(exit);
  }
  await page.waitForTimeout(180);
  const counters = await page.evaluate(() => [
    stats.keys,
    stats.active,
    stats.luogu,
    document.querySelectorAll('[data-cfds-wall]').length,
    document.querySelectorAll('[data-cfds-glass="problem"]').length,
  ]);
  assert.deepEqual(counters, [0, active, 1, 1, 1]);
  console.log('PASS 10 mount cycles, 30 theme changes, [keys, observers, Luogu, wall, toolbar]', counters);
  await click('.ide-btn');
  await page.keyboard.type('(');
  assert.equal(await val('.code-area', 'value'), '()');
  await page.keyboard.press('Backspace');
  assert.equal(await val('.code-area', 'value'), '');
  await page.keyboard.type('{');
  await page.keyboard.press('Enter');
  assert.equal(await val('.code-area', 'value'), '{\n    }');
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction(() => find('.verdict-chip').textContent.includes('等待评测'));
  await click(exit);
  await page.waitForTimeout(720);
  assert.equal(posts.length, 1);
  await page.evaluate(() => (window.delay = 1500));
  await click('.ide-btn');
  await click('.translate-now');
  await click(exit);
  await page.waitForFunction(() => stats.aborts === 1);
  assert.equal(await val('.cfds-full'), undefined);
  await page.evaluate(() => {
    window.delay = 0;
  });
  await click('.toolbar .primary');
  await page.waitForSelector('.cfds-full');
  await page.evaluate(() => find('.cfds-full').remove());
  await click('.toolbar .primary');
  await page.waitForFunction(() => find('.toolbar .status').textContent === '已缓存');
  assert.equal(await page.evaluate(() => stats.translations), 2);
  await click('.ide-btn');
  await page.evaluate(() => find('.code-area').getRootNode().host.remove());
  await page.waitForFunction(() => stats.keys === 0 && document.documentElement.style.overflow === '');
  await click('.config-btn');
  await preview('classic');
  await page.evaluate(() => find('dialog').getRootNode().host.remove());
  await page.waitForFunction(() => document.documentElement.dataset.cfdsTheme === 'liquid');
  await click('.cfds-appearance');
  await page.evaluate(async () => {
    const file = find('.lg-prefs input[type=file]');
    const c = document.createElement('canvas');
    const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'test.png', { type: 'image/png' }));
    file.files = dt.files;
    file.dispatchEvent(new Event('change'));
  });
  await page.waitForFunction(() => find('.lg-note').textContent.includes('已生成预览'));
  await click('.buttons .primary');
  await page.waitForFunction(() => db['cfds.glass.light.v1']?.paper === 'local' && !find('dialog'));
  assert.equal(
    await page.evaluate(() => db['cfds.glass.light.v1'].photo.startsWith('data:image/jpeg;base64,')),
    true,
  );
  await click('.cfds-appearance');
  await click('button[data-paper="Sage"]');
  await page.evaluate(() => {
    window.quota = 'cfds.glass.light.v1';
  });
  await click('.buttons .primary');
  await page.waitForFunction(() => find('dialog form > .err').textContent.includes('存储空间'));
  await click(cancel);
  assert.equal(await page.evaluate(() => db['cfds.glass.light.v1'].paper), 'local');
  await page.evaluate(() => {
    window.quota = '';
    db['cfds.uiTheme'] = 'antigravity';
    db['cfds.nightMode'] = true;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal(await page.getAttribute('html', 'data-cfds-theme'), 'antigravity');
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    db['cfds.uiTheme'] = 'classic';
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  assert.equal(await page.getAttribute('html', 'data-cfds-theme'), null);
  assert.equal(await page.locator('.cfds-night-toggle').count(), 1);
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })),
  );
  assert.equal(await page.evaluate(() => stats.active), 0);
  await close();
  console.log(
    'PASS keyboard, cancelled polling and IDE translation, cached reconstruction, orphan cleanup, wallpaper load/quota/cancel, page lifecycle',
  );
  const feed = await open(browser, { path: '/blog/entry/42', content: '<div id="dynamic"></div>' });
  await feed.page.evaluate((html) => {
    document.getElementById('dynamic').innerHTML = html;
  }, archive);
  await feed.page.waitForSelector('.cfds-comment-launch');
  await feed.click('.toolbar .primary');
  await feed.page.waitForSelector('.topic .cfds-full');
  await feed.click('.cfds-comment-launch');
  await feed.page.waitForSelector('.comments .cfds-full');
  assert.equal(await feed.page.evaluate(() => stats.translations), 2);
  await feed.page.evaluate(() => {
    const root = document.querySelector('.comments');
    root.append(root.firstElementChild);
  });
  assert.equal(await feed.page.locator('.comments .cfds-full').count(), 1);
  await feed.page.evaluate(() => document.querySelector('.topic').remove());
  await feed.page.waitForFunction(() => !document.querySelector('#dynamic > [data-cfds-v1]'));
  await feed.close();
  const form = await open(browser, {
    path: '/problemset/customtest',
    content:
      '<form><textarea name="sourceCode"></textarea><textarea name="input"></textarea><select name="programTypeId"><option value="31">Python</option></select></form>',
    values: {
      'cfds.ide.transfer.v1': {
        target: 'customtest',
        path: problem,
        scope: '/problemset',
        time: Date.now(),
        lang: '31',
        input: '3 4',
        code: 'print(7)',
      },
    },
  });
  assert.equal(await form.val('[name=input]', 'value'), '3 4');
  assert.equal(await form.val('[name=sourceCode]', 'value'), 'print(7)');
  await form.close();
  const sound = await open(browser, {
    path: '/problemset/status',
    content: '<table><tr data-submission-id="42"><td class="verdict-cell">Running</td></tr></table>',
    session: {
      'cfds.pendingVerdict.v1': { scope: '/problemset', id: '42', time: Date.now(), handle: 'fixture' },
    },
  });
  const clips = await sound.page.evaluate(async () => {
    const audio = new OfflineAudioContext(1, 1, 44100);
    const durations = [];
    for (const key of ['ac', 'other']) {
      const data = db['cfds.verdictSoundDefaults'][key];
      const buffer = Uint8Array.from(atob(data.split(',')[1]), (ch) => ch.charCodeAt(0));
      const clip = await audio.decodeAudioData(buffer.buffer);
      durations.push(clip.duration);
    }
    window.played = 0;
    window.AudioContext = class {
      state = 'running';
      async resume() {}
      async decodeAudioData() {
        return { duration: 1 };
      }
      createBufferSource() {
        return {
          connect() {},
          start() {
            window.played++;
          },
        };
      }
    };
    document.querySelector('.verdict-cell').textContent = 'Accepted';
    return durations;
  });
  assert.ok(clips.every((d) => d > 0));
  await sound.page.waitForFunction(() => sessionStorage.getItem('cfds.lastVerdictSound') === '42');
  await sound.page.evaluate(() => (document.querySelector('.verdict-cell').textContent = 'Accepted'));
  assert.equal(await sound.page.evaluate(() => window.played), 1);
  assert.equal(await sound.page.evaluate(() => stats.active), 1);
  await sound.close();
  console.log(
    'PASS dynamic blog/comments, custom-test transfer, single verdict playback mock; decoded durations (s)',
    clips,
  );
}
