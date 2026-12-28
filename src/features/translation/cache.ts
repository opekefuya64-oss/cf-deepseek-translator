import { CACHE } from '../../core/config';
import { type TranslationData } from '../../core/records';
import { storage } from '../../core/storage';
export function readCache() {
  const c = storage.get(CACHE, []);
  return Array.isArray(c) ? c : [];
}
export function cachePut(sig: string, data: TranslationData) {
  try {
    const list = [
      [sig, data] as [string, TranslationData],
      ...readCache().filter((p) => Array.isArray(p) && p[0] !== sig),
    ].slice(0, 64);
    while (list.length && JSON.stringify(list).length > 350000) list.pop();
    storage.set(CACHE, list);
  } catch {
    /* Optional cache: storage exhaustion must not prevent translation. */
  }
}
