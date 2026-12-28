import type { Theme, SurfaceKind } from '../types';
import { Scope } from '../../core/lifecycle';
import { make, owned } from '../../utils/dom';
import { icons } from './icons';
import { settings } from './settings';
import nightStyles from './night.css';
import page from './styles.css';
import site from './site.css';
import common from './controls.css';
import toolbar from './toolbar.css';
import preferences from './settings.css';
import workspace from './workspace.css';

function pin(host: HTMLElement, life: Scope) {
  if (!window.IntersectionObserver) return;
  const marker = owned(make('div'));
  marker.style.cssText = 'height:1px;margin-bottom:-1px;pointer-events:none';
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!life.signal.aborted)
        host.toggleAttribute('data-pinned', !entry.isIntersecting && entry.boundingClientRect.top < 10);
    },
    { rootMargin: '-9px 0px 0px' },
  );
  host.before(marker);
  observer.observe(marker);
  life.defer(() => {
    observer.disconnect();
    marker.remove();
    host.removeAttribute('data-pinned');
  });
}

function studio(root: ShadowRoot, bar: HTMLElement, life: Scope) {
  const title = bar.querySelector<HTMLElement>('.ide-title')!;
  const name = make('span', bar.dataset.problem, 'ag-title');
  name.title = name.textContent;
  const draft = root.querySelector<HTMLElement>('.editor-status span')!;
  const footer = draft.parentElement!;
  const toggle = bar.querySelector<HTMLElement>('[data-switch]')!;
  const pane = root.querySelector('.pane-head .top-right')!;
  title.after(name, draft);
  pane.append(toggle);
  const code = make('div', null, 'ag-file');
  const file = make('strong', '代码编辑器');
  code.append(file, make('span', 'Ctrl + Enter  运行当前'));
  root.querySelector('.editor-wrap')!.before(code);
  const handle = root.querySelector<HTMLElement>('.splitter')!;
  const left = root.querySelector<HTMLElement>('.left-pane')!;
  handle.tabIndex = 0;
  handle.setAttribute('role', 'separator');
  handle.setAttribute('aria-orientation', 'vertical');
  handle.setAttribute('aria-label', '调整题面宽度');
  function ratio() {
    return parseFloat(left.style.width) || 42;
  }
  const sync = () => handle.setAttribute('aria-valuenow', String(Math.round(ratio())));
  sync();
  handle.addEventListener('pointerup', sync, { signal: life.signal });
  handle.addEventListener(
    'keydown',
    (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      left.style.width = Math.max(22, Math.min(72, ratio() + (e.key === 'ArrowLeft' ? -4 : 4))) + '%';
      sync();
    },
    { signal: life.signal },
  );
  life.defer(() => {
    for (const attr of ['tabindex', 'role', 'aria-label', 'aria-valuenow', 'aria-orientation'])
      handle.removeAttribute(attr);
    name.remove();
    code.remove();
    footer.prepend(draft);
    title.after(toggle);
  });
}

const surfaces = new Map<HTMLElement, { life: Scope; paint?: () => void }>();
let active: Scope | undefined;
function remove(host: HTMLElement) {
  surfaces.get(host)?.life.dispose();
  surfaces.delete(host);
}
function visibility() {
  for (const host of surfaces.keys()) host.toggleAttribute('data-paused', document.hidden);
}
function mount(host: HTMLElement, el: HTMLElement, kind: SurfaceKind) {
  const root = el.getRootNode();
  if (!(root instanceof ShadowRoot) || surfaces.has(host)) return;
  const life = new Scope();
  const sheet = make(
    'style',
    common + (kind === 'ide' ? workspace : kind === 'settings' ? preferences : toolbar),
  );
  surfaces.set(host, { life });
  host.dataset.cfdsAg = kind;
  host.toggleAttribute('data-paused', document.hidden);
  root.append(sheet);
  life.defer(() => {
    sheet.remove();
    delete host.dataset.cfdsAg;
    host.removeAttribute('data-paused');
  });
  if (kind === 'problem') pin(host, life);
  if (kind === 'settings') surfaces.get(host)!.paint = settings(el, life);
  if (kind === 'ide') studio(root, el, life);
}
export const antigravityTheme: Theme = {
  id: 'antigravity',
  name: 'Antigravity',
  styles: page + site + icons,
  nightStyles,
  mount,
  unmount: remove,
  activate() {
    active = new Scope();
    document.addEventListener('visibilitychange', visibility, { signal: active.signal });
  },
  refresh() {
    for (const item of surfaces.values()) item.paint?.();
  },
  deactivate() {
    active?.dispose();
    active = undefined;
    for (const host of surfaces.keys()) remove(host);
  },
};
