import { type TranslationData } from '../../core/records';
import { type Batch } from './types';
import { tokens } from './tokenizer';
export function valid(batch: Batch, data: unknown): data is TranslationData {
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length !== batch.length)
    return false;
  const marks = (s: string) => (s.match(tokens) || []).sort().join('|');
  const values = data as Record<string, unknown>;
  return batch.every(({ item }) => {
    const value = values[item.id];
    return (
      Object.hasOwn(values, item.id) &&
      typeof value === 'string' &&
      !!value.trim() &&
      marks(value) === marks(item.text)
    );
  });
}
