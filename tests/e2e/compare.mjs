import { open, launch, script, statement, archive } from './harness.mjs';
import { PNG } from 'pngjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const dir = process.env.CF_REPORT || 'test-results';
const ref = process.argv.includes('--baseline');
if (ref && !process.env.CF_SCRIPT) throw Error('Set CF_SCRIPT to the reference userscript');
const baseline = !ref && JSON.parse(readFileSync(dir + '/before/report.json', 'utf8'));
const out = dir + (ref ? '/before' : '/after');
mkdirSync(out, { recursive: true });
const browser = await launch();
const report = {
  browser: browser.version(),
  raster: process.env.CF_RASTER === 'software' ? 'software' : 'default',
  bytes: Buffer.byteLength(script),
  cases: {},
  diff: {},
};
async function shot(page, name) {
  await page.mouse.move(1, 840);
  await page.evaluate(() => document.fonts.ready);
  // Wait for finite dialog and backdrop transitions before comparing pixels.
  await page.evaluate(async () => {
    const dialog = find('dialog');
    if (dialog)
      await Promise.allSettled(
        dialog
          .getAnimations({ subtree: true })
          .filter((a) => a.effect.getTiming().iterations !== Infinity)
          .map((a) => a.finished),
      );
  });
  // The closed editor's caret and the finite canvas intro aren't CSS animations.
  await page.evaluate(() => find('.code-area')?.blur());
  const wave = await page.evaluate(() => !!find('.ag-brand canvas'));
  await page.waitForTimeout(wave ? 1850 : name.includes('settings') ? 800 : 420);
  const buf = await page.screenshot({ animations: 'disabled', caret: 'hide' });
  writeFileSync(out + '/' + name + '.png', buf);
  if (!ref) {
    const old = PNG.sync.read(readFileSync(dir + '/before/' + name + '.png'));
    const cur = PNG.sync.read(buf);
    assert.equal(old.data.length, cur.data.length);
    let pixels = 0,
      maxDelta = 0;
    for (let i = 0; i < old.data.length; i += 4)
      if (old.data.readUInt32BE(i) !== cur.data.readUInt32BE(i)) {
        pixels++;
        for (let c = 0; c < 4; c++)
          maxDelta = Math.max(maxDelta, Math.abs(old.data[i + c] - cur.data[i + c]));
      }
    report.diff[name] = { pixels, maxDelta };
  }
}
try {
  if (baseline) {
    assert.equal(baseline.browser, report.browser, 'Use the same browser version for both captures');
    assert.equal(baseline.raster, report.raster, 'Use the same renderer for both captures');
  }
  const tmp = await browser.newPage();
  const photo = await tmp.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 400;
    const ctx = c.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 640, 400);
    gradient.addColorStop(0, '#5988aa');
    gradient.addColorStop(1, '#e4b289');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 640, 400);
    return c.toDataURL('image/jpeg');
  });
  await tmp.close();
  for (const theme of ['classic', 'antigravity', 'liquid', 'legacy'])
    for (const night of [false, true])
      for (const path of [undefined, '/problemset']) {
        const name = [theme, night ? 'night' : 'day', path ? 'archive' : 'problem'].join('-');
        const { page, click, close } = await open(browser, {
          path,
          values: { 'cfds.uiTheme': theme, 'cfds.nightMode': night },
        });
        await shot(page, name);
        if (!path && (theme === 'liquid' || theme === 'antigravity')) {
          await click('.config-btn');
          await shot(page, name + '-settings');
          await click('.buttons button:nth-child(2)');
          await page.waitForFunction(() => !find('dialog'));
          await click('.ide-btn');
          await shot(page, name + '-ide');
        }
        await close();
      }
  const scenarios = {
    wallpaper: { values: { 'cfds.uiTheme': 'liquid', 'cfds.glass.light.v1': { paper: 'local', photo } } },
    comments: {
      path: '/blog/entry/1',
      content:
        archive +
        '<div class="comments">' +
        '<div class="comment-content">Sample text</div>'.repeat(400) +
        '</div>',
    },
    long: {
      content: statement.replace(
        '<p>Given',
        () => '<p>Read the next example.</p>'.repeat(450) + '<p>Given',
      ),
    },
  };
  for (const [key, options] of Object.entries(scenarios)) {
    const runs = (report.cases[key] = []);
    for (let i = 0; i < 5; i++) {
      const { page, close } = await open(browser, options);
      await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0);
      await page.waitForTimeout(220);
      if (key === 'wallpaper' && !i) await shot(page, key);
      const data = await page.evaluate(async () => {
        const snap = { ...stats, fcp: performance.getEntriesByName('first-contentful-paint')[0].startTime };
        const t = performance.now();
        for (let j = 0; j < 10; j++) {
          scrollTo(0, (document.body.scrollHeight * j) / 10);
          await new Promise(requestAnimationFrame);
        }
        scrollTo(0, 0);
        snap.scroll10 = performance.now() - t;
        if (find('.ide-btn')) {
          let time = 0,
            switchTime = 0;
          for (let j = 0; j < 5; j++) {
            const a = performance.now();
            find('.ide-btn').click();
            find('.topbar').getBoundingClientRect();
            find('.topbar .top-right button:last-child').click();
            time += performance.now() - a;
            find('.config-btn').click();
            const b = performance.now();
            for (const id of ['antigravity', 'classic', 'liquid']) {
              find('input[value="' + id + '"]').click();
              document.body.getBoundingClientRect();
            }
            switchTime += performance.now() - b;
            find('.buttons button:nth-child(2)').click();
          }
          snap.ide = time / 5;
          snap.theme = switchTime / 15;
        }
        return snap;
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('HeapProfiler.collectGarbage');
      data.heap = (await cdp.send('Runtime.getHeapUsage')).usedSize;
      data.after = await page.evaluate(() => ({ ...stats }));
      runs.push(data);
      await close();
    }
  }
  writeFileSync(out + '/report.json', JSON.stringify(report, null, 2) + '\n');
  console.log(out, report.browser, report.bytes, report.diff);
  if (!ref && Object.keys(report.diff).length)
    assert.ok(
      Object.values(report.diff).every((x) => x.pixels === 0),
      'Inspect changed pixels in report.json',
    );
} finally {
  await browser.close();
}
