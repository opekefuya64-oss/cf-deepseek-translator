export const own = 'data-cfds-v1';
export function owned<T extends Element>(el: T) {
  el.setAttribute(own, '');
  return el;
}
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text?: string | null,
  cls?: string,
): HTMLElementTagNameMap[K];
export function make(tag: string, text?: string | null, cls?: string): HTMLElement;
export function make(tag: string, text?: string | null, cls?: string) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
export const button = (label: string, cls?: string) => {
  const el = make('button', label, cls);
  el.type = 'button';
  return el;
};
export function hiddenByStyle(node: Element) {
  const { display, visibility } = getComputedStyle(node);
  return display === 'none' || visibility === 'hidden';
}
