import { IDE_LANG_KEY, IDE_LANGS_CACHE_KEY } from '../../core/config';
import { storage } from '../../core/storage';

export const DEFAULT_IDE_LANGS = [
  { id: '91', name: 'GNU G++23 14.2 (64 bit, msys2)' },
  { id: '89', name: 'GNU G++20 13.2 (64 bit, winlibs)' },
  { id: '54', name: 'GNU G++17 7.3.0' },
  { id: '31', name: 'Python 3' },
  { id: '70', name: 'PyPy 3-64' },
  { id: '43', name: 'GNU GCC C11' },
  { id: '87', name: 'Java 21' },
  { id: '75', name: 'Rust' },
];
export function savedIdeLang() {
  try {
    return String(storage.get(IDE_LANG_KEY, DEFAULT_IDE_LANGS[0].id));
  } catch {
    return DEFAULT_IDE_LANGS[0].id;
  }
}
export function cachedIdeLangs() {
  try {
    const data = storage.get(IDE_LANGS_CACHE_KEY, null);
    if (
      data &&
      Array.isArray(data.items) &&
      data.items.every((i) => typeof i?.id === 'string' && typeof i.name === 'string') &&
      data.items.length &&
      Date.now() - (data.time || 0) < 86_400_000
    ) {
      return data.items;
    }
  } catch {}
  return null;
}
export function isCfChallenge(res: Response, text: string) {
  if (res && (res.status === 403 || res.status === 503 || res.status === 429)) return true;
  try {
    if (res?.headers?.get('cf-mitigated') === 'challenge') return true;
  } catch {}
  if (/\/enter(?:[/?#]|$)|\/login(?:[/?#]|$)/i.test(res?.url || '')) return true;
  return /cf-turnstile|challenges\.cloudflare\.com|Just a moment|Verify you are human|Checking your browser/i.test(
    text || '',
  );
}
export async function fetchIdeLangs(scope: string, signal?: AbortSignal) {
  const cached = cachedIdeLangs();
  if (cached) return cached;
  const extract = (doc: Document) => {
    const sel = doc.querySelector<HTMLSelectElement>('select[name="programTypeId"]');
    if (!sel) return null;
    const items = [...sel.options]
      .filter((opt) => !opt.disabled && opt.value)
      .map((opt) => ({ id: opt.value, name: opt.textContent.trim() }));
    return items.length ? items : null;
  };
  const inlineItems = extract(document);
  if (inlineItems) {
    try {
      storage.set(IDE_LANGS_CACHE_KEY, { time: Date.now(), items: inlineItems });
    } catch {}
    return inlineItems;
  }
  const urls = [scope + '/customtest', '/problemset/customtest'];
  for (const path of new Set(urls)) {
    if (signal?.aborted) break;
    try {
      const res = await fetch(new URL(path, location.origin).href, { credentials: 'same-origin', signal });
      const text = await res.text();
      if (signal?.aborted) break;
      if (!res.ok || isCfChallenge(res, text)) continue;
      const doc = new DOMParser().parseFromString(text, 'text/html');
      const items = extract(doc);
      if (items) {
        try {
          storage.set(IDE_LANGS_CACHE_KEY, { time: Date.now(), items });
        } catch {}
        return items;
      }
    } catch {}
  }
  return DEFAULT_IDE_LANGS;
}
