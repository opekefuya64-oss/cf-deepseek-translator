import { isolate, Features } from './core/lifecycle';
import { make } from './utils/dom';
import { applySavedStyle } from './core/preferences';
import { uiControls, untouchedUi, localizeControl } from './features/localization/index';
import { createIde } from './features/ide/index';
import { type ThemeManager } from './themes/manager';
import { nightSurfaceRepair } from './themes/night/repair';
import { addNightSwitch } from './themes/night/index';
import { setupCustomTestPrefill } from './features/submission/forms';
import { setupProblemPrefill } from './features/submission/index';
import { rememberBundledSounds } from './features/verdict/audio';
import { watchVerdicts } from './features/verdict/index';
import { createSettings } from './ui/settings/index';
import { createReading } from './ui/toolbar/index';
import { observePage } from './core/observer';
import translationCss from './features/translation/styles.css';
import commentCss from './ui/toolbar/comment.css';
export function bootstrap(theme: ThemeManager) {
  const features = new Features();
  const settings = createSettings(theme);
  const ide = createIde(theme, settings.isOpen);
  const reading = createReading(theme, settings.open, ide.open);
  features.mount('early', (life) => {
    life.defer(() => theme.dispose());
    if (document.documentElement) theme.early();
    else {
      const observer = new MutationObserver(() => {
        if (document.documentElement) {
          observer.disconnect();
          theme.early();
        }
      });
      life.observe(observer, document, { childList: true });
    }
  });
  function initialize() {
    features.mount('settings', (life) => {
      life.defer(settings.dispose);
      GM_registerMenuCommand('CF 双语题面：翻译设置', () => settings.open(null));
    });
    features.mount('sounds', rememberBundledSounds);
    features.mount('verdict', watchVerdicts);
    features.mount('submission', setupProblemPrefill);
    features.mount('custom-test', setupCustomTestPrefill);
    features.mount('appearance', (life) => {
      applySavedStyle();
      const sheet = make('style', translationCss + commentCss);
      document.head.append(sheet);
      life.defer(() => sheet.remove());
      const repair = nightSurfaceRepair(() => theme.protectedSurfaces);
      theme.ready(repair);
      const syncNightMode = addNightSwitch(theme, () => settings.open(null, true), life);
      function syncAppearance() {
        applySavedStyle();
        if (!settings.isOpen()) theme.restore();
        syncNightMode();
      }
      document.addEventListener(
        'visibilitychange',
        () => {
          if (!document.hidden) syncAppearance();
        },
        { signal: life.signal },
      );
      window.addEventListener('pageshow', syncAppearance, { signal: life.signal });
    });
    features.mount('localization', () =>
      document.querySelectorAll(uiControls).forEach((el) => isolate('localize', () => localizeControl(el))),
    );
    features.mount('reading', (life) => {
      life.defer(ide.dispose);
      life.defer(reading.dispose);
      const mount = (el: Element) => isolate('toolbar', () => reading.mount(el));
      document.querySelectorAll(reading.readingTargets).forEach(mount);
      observePage(life, {
        controls: uiControls,
        ignore: untouchedUi,
        localize: localizeControl,
        reconcile(records) {
          if (records.some((r) => Array.from(r.removedNodes).some((n) => n instanceof Element))) {
            ide.reconcile();
            settings.reconcile();
            reading.reconcile();
          }
          theme.reconcile(records);
        },
        scan(root) {
          if (root.matches(reading.readingTargets)) mount(root);
          root.querySelectorAll(reading.readingTargets).forEach(mount);
        },
      });
    });
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted) features.dispose();
  });
  return features;
}
