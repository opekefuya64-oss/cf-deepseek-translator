export type SurfaceKind = 'problem' | 'blog' | 'comment' | 'ide' | 'settings' | 'nav';
export interface SurfacePort {
  mount(element: HTMLElement, kind: SurfaceKind): void;
  unmount(host: HTMLElement): void;
}

export interface ThemeEditor {
  section: HTMLElement;
  show(on: boolean): void;
  save(): void;
  dispose(): void;
}
export interface Theme {
  readonly id: string;
  readonly name: string;
  styles?: string;
  nightStyles?: string;
  protectedSurfaces?: string;
  activate?(): void;
  deactivate?(): void;
  ready?(): void;
  dispose?(): void;
  mount?(host: HTMLElement, element: HTMLElement, kind: SurfaceKind): void;
  unmount?(host: HTMLElement): void;
  refresh?(): void;
  reconcile?(records: MutationRecord[]): void;
  editor?(open: boolean): ThemeEditor;
}
