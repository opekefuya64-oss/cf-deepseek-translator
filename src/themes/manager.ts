import type { Theme, ThemeEditor, SurfaceKind, SurfacePort } from './types';
import { NIGHT_KEY, THEME_KEY } from '../core/config';
import { storage } from '../core/storage';
import { owned, make, button } from '../utils/dom';

import nightStyles from './night/styles.css';
export class ThemeManager implements SurfacePort {
  private registry = new Map<string, Theme>();
  private surfaces = new Map<HTMLElement, { element: HTMLElement; kind: SurfaceKind }>();
  private active?: Theme;
  private shortcut?: HTMLButtonElement;
  private repair?: (on: boolean, force?: boolean) => void;
  private sheet?: HTMLStyleElement;
  register(theme: Theme) {
    if (this.registry.has(theme.id)) throw Error('Duplicate theme ' + theme.id);
    this.registry.set(theme.id, theme);
    return this;
  }
  get choices() {
    return [...this.registry.values()].map((t) => [t.id, t.name] as const);
  }
  get protectedSurfaces() {
    return this.active?.protectedSurfaces;
  }
  saved() {
    const value = storage.get(THEME_KEY, 'classic');
    const id = value === 'apple' ? 'liquid' : value;
    return this.registry.has(id) ? id : 'classic';
  }
  restore() {
    this.preview(this.saved());
  }
  persist(id: string) {
    if (this.registry.has(id)) storage.set(THEME_KEY, id);
  }
  preview(id: string) {
    const theme = this.registry.get(id);
    if (!theme || !document.documentElement || theme === this.active) return;
    this.deactivate();
    this.active = theme;
    const root = document.documentElement;
    if (id === 'classic') root.removeAttribute('data-cfds-theme');
    else root.setAttribute('data-cfds-theme', id);
    theme.activate?.();
    for (const [host, { element, kind }] of this.surfaces)
      if (host.isConnected) theme.mount?.(host, element, kind);
    if (this.shortcut) this.shortcut.hidden = !theme.editor;
    if (root.hasAttribute('data-cfds-night')) this.repair?.(true, true);
  }
  early() {
    const root = document.documentElement;
    root.toggleAttribute('data-cfds-night', storage.get(NIGHT_KEY, false) === true);
    this.restore();
    const all = [...this.registry.values()];
    this.sheet ??= make(
      'style',
      all.map((t) => t.styles).join('') + nightStyles + all.map((t) => t.nightStyles).join(''),
    );
    if (!this.sheet.isConnected) (document.head || root).append(this.sheet);
  }
  ready(repair: (on: boolean, force?: boolean) => void) {
    this.repair = repair;
    for (const theme of this.registry.values()) theme.ready?.();
  }
  setDarkMode(on: boolean) {
    document.documentElement.toggleAttribute('data-cfds-night', on);
    this.refresh();
    this.repair?.(on);
  }
  refresh() {
    this.active?.refresh?.();
  }
  mount(element: HTMLElement, kind: SurfaceKind) {
    const root = element.getRootNode();
    const host = root instanceof ShadowRoot ? (root.host as HTMLElement) : element;
    if (this.surfaces.get(host)?.element === element) return;
    if (this.surfaces.has(host)) this.unmount(host);
    this.surfaces.set(host, { element, kind });
    this.active?.mount?.(host, element, kind);
  }
  unmount(host: HTMLElement) {
    this.active?.unmount?.(host);
    this.surfaces.delete(host);
  }
  reconcile(records: MutationRecord[]) {
    if (records.some((r) => Array.from(r.removedNodes).some((node) => node instanceof Element)))
      for (const host of this.surfaces.keys()) if (!host.isConnected) this.unmount(host);
    this.active?.reconcile?.(records);
  }
  editors(open: boolean) {
    const panels = new Map<string, ThemeEditor>();
    for (const t of this.registry.values()) if (t.editor) panels.set(t.id, t.editor(open));
    return {
      sections: [...panels.values()].map((p) => p.section),
      show(id: string) {
        panels.forEach((p, k) => p.show(k === id));
      },
      save() {
        panels.forEach((p) => p.save());
      },
      dispose() {
        panels.forEach((p) => p.dispose());
      },
    };
  }
  addShortcut(toggle: HTMLElement, open: () => void) {
    const el = (this.shortcut = owned(button('外观', 'cfds-appearance')));
    el.hidden = !this.active?.editor;
    el.addEventListener('click', open);
    toggle.before(el);
  }
  private deactivate() {
    const old = this.active;
    if (!old) return;
    for (const host of this.surfaces.keys()) old.unmount?.(host);
    old.deactivate?.();
    this.active = undefined;
  }
  dispose() {
    this.deactivate();
    for (const theme of this.registry.values()) theme.dispose?.();
    this.registry.clear();
    this.surfaces.clear();
    this.sheet?.remove();
    this.shortcut?.remove();
    this.repair?.(false);
    this.repair = undefined;
    document.documentElement.removeAttribute('data-cfds-theme');
    document.documentElement.removeAttribute('data-cfds-night');
  }
}
