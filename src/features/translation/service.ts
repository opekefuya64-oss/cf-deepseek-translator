import { type ReadingKind, type Row } from './types';
import { packetize } from './packetizer';
import { type TranslationProvider } from './providers/types';
import { deepseek } from './providers/deepseek';
import { valid } from './validator';
import { readCache, cachePut } from './cache';
const signupTerms = /\b(?:registrations?|register(?:s|ed|ing)?|sign(?:s|ed|ing)?[\s-]?up)\b|регистр/iu;
export async function translateRows(
  rows: Row[],
  kind: ReadingKind,
  key: string,
  selected: string,
  signal: AbortSignal,
  report: () => void,
  provider: TranslationProvider = deepseek,
) {
  const cache = readCache();
  const batches = packetize(rows);
  let fetched = 0;
  for (const batch of batches) {
    if (signal.aborted) throw Error('已取消。');
    const items = batch.map((b) => b.item);
    const signature = [kind === 'problem' ? 1 : kind, selected, items];
    // Refresh old wording only for batches touched by the registration glossary.
    if (items.some((item) => signupTerms.test(item.text))) signature.push('signup-terms-v1');
    // v1.14.1 used an implicit DeepSeek namespace. Other providers must not reuse it.
    if (provider.id !== 'deepseek') signature.push('provider:' + provider.id);
    const sig = JSON.stringify(signature);
    let data: unknown = cache.find((p) => Array.isArray(p) && p[0] === sig)?.[1];
    if (!valid(batch, data)) {
      report();
      data = await provider.translate({ items, key, selected, kind }, signal);
      fetched++;
      if (!valid(batch, data)) throw new Error('译文缺少段落或公式标记，请重试。');
      if (signal.aborted) throw Error('已取消。');
      cachePut(sig, data);
    }
    if (signal.aborted) throw new Error('已取消。');
    for (const { row, index, item } of batch) row.parts[index] = data[item.id].trim();
  }
  return fetched;
}
