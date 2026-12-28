import { LUOGU_CACHE_KEY } from '../../core/config';
import { type LuoguStatus, type LuoguEntry } from '../../core/records';
import { storage } from '../../core/storage';
export function luoguCacheTtl(entry: LuoguStatus) {
  if (!entry?.exists) return 12 * 3_600_000;
  return entry.hasZh ? 7 * 86_400_000 : 86_400_000;
}
function readLuoguCache() {
  const raw = storage.get(LUOGU_CACHE_KEY, []);
  return Array.isArray(raw) ? raw : [];
}
export function getLuoguCached(pid: string) {
  const hit = readLuoguCache().find((item) => Array.isArray(item) && item[0] === pid)?.[1];
  if (!hit || typeof hit !== 'object' || typeof hit.exists !== 'boolean' || !Number.isFinite(hit.at))
    return null;
  if (Date.now() - hit.at >= luoguCacheTtl(hit)) return null;
  return { exists: hit.exists, hasZh: hit.hasZh === true };
}
export function putLuoguCache(pid: string, result: LuoguStatus) {
  try {
    const entry = { exists: result.exists === true, hasZh: result.hasZh === true, at: Date.now() };
    const list: [string, LuoguEntry][] = [
      [pid, entry] as [string, LuoguEntry],
      ...readLuoguCache().filter((item) => Array.isArray(item) && item[0] !== pid),
    ].slice(0, 256);
    storage.set(LUOGU_CACHE_KEY, list);
  } catch {
    /* Optional cache: storage exhaustion must not block Luogu lookup. */
  }
}
