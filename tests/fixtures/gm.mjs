import { vi, beforeEach, afterEach } from 'vitest';
export const db = new Map();
beforeEach(() => {
  db.clear();
  document.body.replaceChildren();
  for (const a of document.documentElement.getAttributeNames())
    if (a.startsWith('data-cfds')) document.documentElement.removeAttribute(a);
  vi.stubGlobal('GM_getValue', (k, f) => structuredClone(db.has(k) ? db.get(k) : f));
  vi.stubGlobal('GM_setValue', (k, v) => db.set(k, structuredClone(v)));
  vi.stubGlobal('GM_deleteValue', (k) => db.delete(k));
  vi.stubGlobal('GM_xmlhttpRequest', () => {
    throw Error('Unexpected request in unit test');
  });
});
afterEach(() => vi.useRealTimers());
