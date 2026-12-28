import type { Theme } from '../types';
import { own, make } from '../../utils/dom';
import { type SurfaceKind } from '../types';
import { type Profile, defaults, profile } from './config';
import { wallpaper } from './wallpaper';
import { materials } from './materials';
import { createMaps } from './displacement';
import { lensFor } from './optics';
import { illumination } from './illumination';
import { editor } from './settings';
import pageCss from './page.css';
import shadowCss from './shadow.css';
export function createLiquidGlass(): Theme {
  const maps = createMaps();
  const mounted = new Map<
    HTMLElement,
    { update: () => void; dispose: () => void; active: () => boolean }
  >();
  let enabled = false,
    serial = 0;
  let background: ReturnType<typeof wallpaper> | null = null,
    current: Profile = defaults(false),
    draft: { dark: boolean; p: Profile } | null = null,
    ready = false;
  const opaque = matchMedia(
    '(forced-colors: active), (prefers-reduced-transparency: reduce), (prefers-contrast: more)',
  );
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const isNight = () => document.documentElement.hasAttribute('data-cfds-night');
  const vars = document.createElement('style');
  function refresh() {
    if (!enabled) return;
    const dark = isNight();
    current = draft?.dark === dark ? draft.p : profile(dark);
    if (!vars.isConnected) (document.head || document.documentElement).append(vars);
    const css = materials(current, dark, opaque);
    if (css !== vars.textContent) vars.textContent = css;
    if (!opaque.matches && !background) {
      background = wallpaper();
      document.documentElement.append(background.host);
    }
    if (opaque.matches) {
      background?.host.remove();
      background = null;
    }
    background?.paint(current, dark);
    const root = document.documentElement;
    root.toggleAttribute('data-cfds-still', current.still || quiet.matches || opaque.matches);
    root.toggleAttribute('data-cfds-flat', !current.spring || root.hasAttribute('data-cfds-still'));
    root.toggleAttribute('data-cfds-lite', current.preset === 'lite' || opaque.matches);
    for (const item of mounted.values()) item.update();
  }
  function watchMedia() {
    if (enabled) refresh();
  }
  function nativeNav() {
    if (!enabled || !ready) return;
    const nav =
      document.querySelector<HTMLElement>('.menu-box,nav.menu-list') ||
      document.querySelector<HTMLElement>('.menu-list-container');
    if (nav && !mounted.has(nav)) {
      mount(nav, nav, 'nav');
    }
  }

  const pageSheet = document.createElement('style');
  pageSheet.textContent = pageCss;
  function mount(host: HTMLElement, el: HTMLElement, kind: SurfaceKind) {
    if (!enabled || mounted.has(host) || !host.isConnected) return;

    const native = kind === 'nav';
    const root = native ? document.body : (el.getRootNode() as ShadowRoot);
    const sheet = native ? null : make('style', shadowCss);
    let wall: ReturnType<typeof wallpaper> | null = null,
      light: AbortController | null = null,
      lens: AbortController | null = null,
      setPower: (() => void) | undefined,
      viewport: IntersectionObserver | undefined,
      visible = true;
    const optical = ['nav', 'problem', 'ide'].includes(kind);
    const update = () => {
      if (kind === 'ide') {
        if (opaque.matches) {
          wall?.host.remove();
          wall = null;
        } else {
          if (!wall) {
            wall = wallpaper();
            root.prepend(wall.host);
          }
          wall.paint(current, isNight());
        }
      }
      const still = document.documentElement.hasAttribute('data-cfds-still');
      if (!native) {
        host.toggleAttribute('data-cfds-still', still);
        host.toggleAttribute('data-cfds-flat', !current.spring || still);
        host.toggleAttribute('data-cfds-lite', current.preset === 'lite' || opaque.matches);
      }
      if (visible && !still && current.shine && kind !== 'comment') {
        if (!light) {
          light = new AbortController();
          illumination(el, light.signal);
        }
      } else {
        light?.abort();
        light = null;
      }
      if (
        optical &&
        visible &&
        current.lens &&
        current.power &&
        !opaque.matches &&
        current.preset !== 'lite' &&
        Array.from(mounted.values()).filter((m) => m !== item && m.active()).length < 3
      ) {
        if (!lens) {
          lens = new AbortController();
          setPower = lensFor(el, root, lens.signal, maps.displacement, () => current.power, ++serial);
        }
        setPower?.();
      } else {
        lens?.abort();
        lens = null;
        setPower = undefined;
      }
    };
    const item = {
      active: () => !!lens,
      update,
      dispose() {
        viewport?.disconnect();
        light?.abort();
        lens?.abort();
        sheet?.remove();
        wall?.host.remove();
        for (const name of ['glass', 'flat', 'still', 'lite']) host.removeAttribute('data-cfds-' + name);
      },
    };
    mounted.set(host, item);
    host.setAttribute('data-cfds-glass', kind);
    if (sheet) root.append(sheet);
    if (optical && window.IntersectionObserver) {
      viewport = new IntersectionObserver(
        ([entry]) => {
          if (mounted.get(host) !== item || entry.isIntersecting === visible) return;
          visible = entry.isIntersecting;
          update();
        },
        { rootMargin: '80px' },
      );
      viewport.observe(el);
    }
    update();
  }
  function remove(host: HTMLElement) {
    mounted.get(host)?.dispose();
    mounted.delete(host);
  }
  function sync(on: boolean) {
    if (enabled === on) return;
    enabled = on;
    if (on) {
      if (!pageSheet.isConnected) (document.head || document.documentElement).append(pageSheet);
      refresh();
      for (const media of [opaque, quiet]) media.addEventListener?.('change', watchMedia);
      nativeNav();
    } else {
      for (const media of [opaque, quiet]) media.removeEventListener?.('change', watchMedia);
      mounted.forEach((_, host) => remove(host));
      maps.clear();
      pageSheet.remove();
      vars.remove();
      background?.host.remove();
      background = null;
      current = defaults(false);
      for (const name of ['flat', 'still', 'lite'])
        document.documentElement.removeAttribute('data-cfds-' + name);
    }
  }
  return {
    id: 'liquid',
    name: 'Liquid Glass',
    activate: () => sync(true),
    deactivate: () => sync(false),
    unmount: remove,
    mount,
    refresh,
    protectedSurfaces:
      '#body,#pageContent,#sidebar,#header,#footer,.menu-box,.menu-list-container,.second-level-menu,.second-level-menu-list,.roundbox,.datatable,.problem-statement,.topic,.comments,.comment-content,.userbox,.problemindexholder,.roundbox-content,.ui-dialog,.popup,.modal-content,.submission-details,.customtest,.submit-form,.sample-test pre,.cfds-full,pre.prettyprint,.rated-user,[class*="verdict-"]',
    editor: (open) =>
      editor(
        open,
        isNight,
        (next) => {
          draft = next;
        },
        refresh,
      ),
    ready() {
      ready = true;
      if (enabled) document.head.append(pageSheet);
      nativeNav();
    },
    reconcile(records) {
      if (!enabled) return;
      let navChanged = false;
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element) || node.hasAttribute(own)) continue;
          const selector = '.menu-box,.menu-list-container,nav.menu-list';
          if (node.matches(selector) || node.querySelector(selector)) navChanged = true;
        }
      }
      if (records.some((r) => r.removedNodes.length))
        for (const host of mounted.keys())
          if (!host.isConnected) {
            remove(host);
            navChanged = true;
          }
      if (navChanged) nativeNav();
    },
  };
}
