import { KEY, MODEL, STYLE_KEY } from './config';
import { type Style } from './records';
import { storage } from './storage';

export function model() {
  const value = storage.get(MODEL, 'deepseek-flash');
  return typeof value === 'string' && value ? value : 'deepseek-flash';
}
export function savedKey() {
  const value = storage.get(KEY, '');
  return typeof value === 'string' ? value : '';
}
export function savedStyle() {
  const value = storage.get(STYLE_KEY, null);
  // In 1.3.x the emphasized preset enabled both options.
  if (value === 'emphasized') return { bold: true, framed: true };
  if (value === 'original') return { bold: false, framed: false };
  return { bold: value?.bold === true, framed: value?.framed === true };
}
export function applyStyle(container: HTMLElement, style: Style) {
  container.toggleAttribute('data-cfds-bold', style.bold);
  container.toggleAttribute('data-cfds-framed', style.framed);
}
export function applySavedStyle() {
  applyStyle(document.documentElement, savedStyle());
}
