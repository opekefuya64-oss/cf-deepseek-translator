import assert from 'node:assert/strict';
import { open, problem } from './harness.mjs';

export async function navigation(browser) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    const first = await open(browser, { context });
    const { page } = first;
    const checkPage = async () => {
      await page.waitForFunction(() => !!find('.toolbar'));
      assert.equal(await page.locator('.cfds-night-toggle').count(), 1);
      assert.equal(await page.evaluate(() => stats.luogu), 1);
      assert.equal(await page.evaluate(() => stats.translations), 0);
    };
    await checkPage();
    await first.click('.ide-btn');
    await page.goto('https://codeforces.com/problemset/problem/4/B');
    await checkPage();
    await page.goBack();
    assert.equal(new URL(page.url()).pathname, problem);
    await checkPage();
    await page.goForward();
    assert.equal(new URL(page.url()).pathname, '/problemset/problem/4/B');
    await checkPage();

    // Share only synthetic appearance values between the GM mocks.
    await page.evaluate(() => {
      window.changes = [];
      document.addEventListener('visibilitychange', () => changes.push(document.visibilityState));
    });
    const second = await open(browser, { context });
    await second.page.bringToFront();
    await second.click('.config-btn');
    await second.click('input[value="liquid"]');
    await second.click('.buttons .primary');
    await second.click('.cfds-night-toggle');
    const appearance = await second.page.evaluate(() => ({
      'cfds.uiTheme': db['cfds.uiTheme'],
      'cfds.nightMode': db['cfds.nightMode'],
    }));
    await page.evaluate((values) => Object.assign(db, values), appearance);
    await page.bringToFront();
    await page.waitForFunction(() => !document.hidden);
    // Some headless shells keep all tabs visible. Report that case explicitly.
    const native = await page.evaluate(() => {
      if (changes.includes('hidden') && changes.at(-1) === 'visible') return true;
      document.dispatchEvent(new Event('visibilitychange'));
      return false;
    });
    assert.equal(await page.getAttribute('html', 'data-cfds-theme'), 'liquid');
    assert.equal(await page.getAttribute('html', 'data-cfds-night'), '');
    await checkPage();
    await second.close();
    await first.close();
    console.log('PASS browser history and two tabs with mock GM, native visibility events:', native);
  } finally {
    await context.close();
  }
}
