import { NIGHT_KEY } from '../../core/config';
import { storage } from '../../core/storage';
import { type Scope } from '../../core/lifecycle';
import { owned, make, button } from '../../utils/dom';
import { type ThemeManager } from '../manager';
export function addNightSwitch(theme: ThemeManager, open: () => void, scope: Scope) {
  const toggle = owned(button('夜间模式', 'cfds-night-toggle'));
  const chooser = document.querySelector('#header .lang-chooser');
  if (chooser) {
    (chooser.querySelector(':scope > div') || chooser).prepend(toggle);
  } else {
    const bar = owned(make('div', null, 'cfds-night-bar'));
    bar.append(toggle);
    (document.querySelector('#pageContent') || document.body).prepend(bar);
  }
  theme.addShortcut(toggle, open);
  function sync() {
    const on = storage.get(NIGHT_KEY, false) === true;
    theme.setDarkMode(on);
    toggle.setAttribute('aria-pressed', String(on));
  }
  toggle.addEventListener('click', () => {
    storage.set(NIGHT_KEY, storage.get(NIGHT_KEY, false) !== true);
    sync();
  });
  scope.defer(() => {
    const bar = toggle.closest('.cfds-night-bar');
    if (bar) bar.remove();
    else toggle.remove();
  });
  sync();
  return sync;
}
