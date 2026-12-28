import { readFileSync, existsSync } from 'node:fs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
export const launch = () =>
  chromium.launch({
    args: process.env.CF_RASTER === 'software' ? ['--disable-gpu'] : [],
    channel: process.env.CF_BROWSER || (existsSync(chromium.executablePath()) ? undefined : 'chrome'),
  });
export const script = readFileSync(process.env.CF_SCRIPT || 'cf-deepseek-translator.user.js', 'utf8');
const fixture = (name) => readFileSync('tests/fixtures/' + name + '.html', 'utf8');
export const problem = '/problemset/problem/4/A';
export const archive = fixture('archive');
export const statement = fixture('problem');
function setup({ values, session, luoguStatus }) {
  window.luoguStatus = luoguStatus;
  const stats = (window.stats = {
    scans: 0,
    callbacks: 0,
    decodes: 0,
    maps: 0,
    translations: 0,
    luogu: 0,
    aborts: 0,
    active: 0,
  });
  const roots = new WeakMap();
  const keys = new Set();
  for (const op of ['addEventListener', 'removeEventListener']) {
    const native = window[op];
    window[op] = function (type, cb, ...args) {
      if (type === 'keydown') {
        if (op === 'addEventListener') keys.add(cb);
        else keys.delete(cb);
        stats.keys = keys.size;
      }
      return native.call(window, type, cb, ...args);
    };
  }
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (o) {
    const r = attach.call(this, o);
    roots.set(this, r);
    return r;
  };
  window.find = (sel) => {
    for (const host of document.querySelectorAll('[data-cfds-v1]')) {
      const el = roots.get(host)?.querySelector(sel);
      if (el) return el;
    }
    return document.querySelector(sel);
  };
  const bitmap = window.createImageBitmap;
  window.createImageBitmap = (...a) => {
    stats.decodes++;
    return bitmap(...a);
  };
  const url = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = function (...a) {
    if (a[0] === 'image/png') stats.maps++;
    return url.apply(this, a);
  };
  for (const api of ['MutationObserver', 'IntersectionObserver', 'ResizeObserver']) {
    const Native = window[api];
    window[api] = class extends Native {
      constructor(cb) {
        // Playwright installs an observer in the main world to detect listener removal.
        const framework = new Error().stack?.includes('InjectedScript.');
        super((...a) => {
          if (!framework) stats.callbacks++;
          cb(...a);
        });
        this.framework = framework;
      }
      observe(...a) {
        if (!this.started && !this.framework) stats.active++;
        this.started = true;
        return super.observe(...a);
      }
      disconnect() {
        if (this.started && !this.framework) stats.active--;
        this.started = false;
        return super.disconnect();
      }
    };
  }
  for (const proto of [Document.prototype, Element.prototype]) {
    const query = proto.querySelectorAll;
    proto.querySelectorAll = function (s) {
      if (s !== '[data-cfds-v1]') stats.scans++;
      return query.call(this, s);
    };
  }
  Object.entries(session).forEach(([k, v]) => sessionStorage.setItem(k, JSON.stringify(v)));
  window.db = {
    'cfds.key': 'fixture-only',
    'cfds.ide.langs.v1': {
      time: Date.now(),
      items: [
        { id: '91', name: 'GNU G++23' },
        { id: '31', name: 'Python 3' },
      ],
    },
    ...values,
  };
  window.GM_getValue = (k, v) => structuredClone(k in db ? db[k] : v);
  window.GM_setValue = (k, v) => {
    if (k === window.quota) throw Error('quota');
    db[k] = structuredClone(v);
  };
  window.GM_deleteValue = (k) => delete db[k];
  window.GM_registerMenuCommand = (_name, cb) => {
    window.menu = cb;
  };
  window.GM = { setClipboard: (t) => (window.copied = t) };
  window.GM_xmlhttpRequest = (o) => {
    const luogu = new URL(o.url).hostname === 'www.luogu.com.cn';
    if (!o.anonymous || (!luogu && o.url !== 'https://api.deepseek.com/chat/completions'))
      throw Error('unexpected request');
    if (luogu) {
      stats.luogu++;
      queueMicrotask(() => o.onload({ status: window.luoguStatus }));
      return { abort() {} };
    }
    stats.translations++;
    const req = JSON.parse(o.data);
    const rows = (window.sent = JSON.parse(req.messages[1].content));
    const content = JSON.stringify(Object.fromEntries(rows.map((i) => [i.id, '译文 ' + i.text])));
    const id = setTimeout(
      () =>
        o.onload({
          status: 200,
          responseText: JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }] }),
        }),
      window.delay || 0,
    );
    return {
      abort() {
        stats.aborts++;
        clearTimeout(id);
        o.onabort();
      },
    };
  };
  window.start = performance.now();
  // Registered before the userscript. The second mark below runs after its ready callback.
  document.addEventListener('DOMContentLoaded', () => (stats.ready = performance.now()));
}
export async function open(
  browser,
  {
    path = problem,
    content = path === problem ? statement : archive,
    values = {},
    session = {},
    luoguStatus = 404,
    source = script,
    context,
  } = {},
) {
  const page = context
    ? await context.newPage()
    : await browser.newPage({
        viewport: { width: 1280, height: 850 },
        deviceScaleFactor: 1,
        serviceWorkers: 'block',
      });
  page.setDefaultTimeout(5000);
  const errors = [],
    posts = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'warning' && m.text().startsWith('[cfds]')) errors.push(m.text());
  });
  const html = fixture('codeforces').replace('<!--content-->', () => content);
  await page.context().route('**/*', (r) => {
    const req = r.request();
    if (
      req.isNavigationRequest() &&
      req.method() === 'GET' &&
      new URL(req.url()).origin === 'https://codeforces.com'
    )
      return r.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    if (req.url() === 'https://codeforces.com/data/customtest') {
      const data = Object.fromEntries(new URLSearchParams(req.postData()));
      posts.push(data);
      return r.fulfill({
        json:
          data.action === 'submitSourceCode'
            ? { customTestSubmitId: 1 }
            : { output: '7\n11\n', stat: '15 ms' },
      });
    }
    errors.push('unexpected network: ' + req.method() + ' ' + new URL(req.url()).pathname);
    return r.abort();
  });
  await page.addInitScript({
    content:
      '(' +
      setup.toString() +
      ')(' +
      JSON.stringify({ values, session, luoguStatus }) +
      ');\n' +
      source +
      '\n;window.stats.early=performance.now()-window.start;document.addEventListener("DOMContentLoaded",()=>{stats.init=performance.now()-stats.ready;stats.total=performance.now()-window.start})',
  });
  await page.goto('https://codeforces.com' + path);
  await page.waitForSelector('.cfds-night-toggle');
  const click = (s) =>
    page.evaluate((s) => {
      const el = find(s);
      if (!el) throw Error('missing ' + s);
      el.click();
    }, s);
  const val = (s, k = 'textContent') => page.evaluate(([s, k]) => find(s)?.[k], [s, k]);
  return {
    page,
    click,
    val,
    posts,
    errors,
    async close() {
      await page.close();
      assert.deepEqual(errors, []);
    },
  };
}
