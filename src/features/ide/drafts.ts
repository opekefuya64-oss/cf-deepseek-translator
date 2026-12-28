import { IDE_DRAFT_KEY } from '../../core/config';
import { type Draft } from '../../core/records';
import { storage } from '../../core/storage';
function ideDrafts(): Record<string, Draft> {
  const data = storage.read(IDE_DRAFT_KEY, null);
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}
export function readIdeDraft(path: string) {
  try {
    const draft = ideDrafts()[path];
    if (typeof draft?.code !== 'string') return null;
    return {
      ...draft,
      lang: typeof draft.lang === 'string' || typeof draft.lang === 'number' ? String(draft.lang) : '',
    };
  } catch {
    return null;
  }
}
export function writeIdeDraft(path: string, entry: Omit<Draft, 'updatedAt'>) {
  try {
    const all = ideDrafts();
    all[path] = { ...entry, updatedAt: Date.now() };
    const keys = Object.keys(all);
    if (keys.length > 100) {
      keys.sort((a, b) => (all[a]?.updatedAt || 0) - (all[b]?.updatedAt || 0));
      for (const oldKey of keys.slice(0, keys.length - 100)) delete all[oldKey];
    }
    storage.set(IDE_DRAFT_KEY, all);
    return true;
  } catch {
    return false;
  }
}
