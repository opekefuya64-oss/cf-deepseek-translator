import { IDE_TRANSFER_KEY } from '../../core/config';
import { type Transfer } from '../../core/records';
import { storage } from '../../core/storage';
export function saveIdeTransfer(payload: Omit<Transfer, 'time'>) {
  try {
    storage.set(IDE_TRANSFER_KEY, { ...payload, time: Date.now() });
  } catch {}
}
export function readIdeTransfer(target: Transfer['target'], path: string | null) {
  try {
    const data = storage.get(IDE_TRANSFER_KEY, null);
    if (
      !data ||
      data.target !== target ||
      typeof data.code !== 'string' ||
      typeof data.lang !== 'string' ||
      !Number.isFinite(data.time)
    )
      return null;
    if (Date.now() - (data.time || 0) > 15 * 60 * 1000) return null;
    if (path && data.path && data.path !== path) return null;
    return data;
  } catch {
    return null;
  }
}
export function clearIdeTransfer(target: Transfer['target'], snapshot?: Transfer) {
  try {
    const data = storage.get(IDE_TRANSFER_KEY, null);
    if (data?.target !== target) return;
    if (
      snapshot &&
      (snapshot.time !== data.time || snapshot.path !== data.path || snapshot.code !== data.code)
    )
      return;
    storage.delete(IDE_TRANSFER_KEY);
  } catch {}
}
