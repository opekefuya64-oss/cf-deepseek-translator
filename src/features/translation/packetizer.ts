import { type Row, type Batch } from './types';
import { tokens } from './tokenizer';
export function pieces(text: string) {
  const out = [];
  while (text.length > 3200) {
    const head = text.slice(0, 3200);
    const boundary = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
    let cut = boundary > 1600 ? boundary + 1 : head.lastIndexOf(' ');
    if (cut < 1200) cut = 3100;
    const start = text.lastIndexOf('⟦', cut - 1);
    if (start >= 0 && text.indexOf('⟧', start) >= cut) cut = start || cut;
    out.push(text.slice(0, cut).trim());
    text = text.slice(cut).trimStart();
  }
  if (text) out.push(text);
  return out;
}
export function packetize(rows: Row[]) {
  const groups: Batch[] = [];
  let batch: Batch = [],
    size = 0;
  rows.forEach((row, idx) => {
    // Keep the original row indexes so existing cached batches still match.
    if (row.fixedHeading) return;
    const parts = pieces(row.text);
    row.parts = Array(parts.length);
    parts.forEach((text, index) => {
      const symbols = Object.fromEntries(
        Array.from(text.matchAll(tokens), (m) => [m[0], row.symbols[Number(m[1]) - 1]?.hint || '']),
      );
      const item = { id: 'p' + idx + '_' + index, text, symbols };
      const cost = JSON.stringify(item).length;
      if (batch.length && (batch.length >= 24 || size + cost > 8000)) {
        groups.push(batch);
        batch = [];
        size = 0;
      }
      batch.push({ row, index, item });
      size += cost;
    });
  });
  if (batch.length) groups.push(batch);
  return groups;
}
