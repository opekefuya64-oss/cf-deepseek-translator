import { KEY, MODEL, STYLE_KEY, SOUND_KEY } from '../../core/config';
import { type Style } from '../../core/records';
import { storage } from '../../core/storage';
import { owned, make, button } from '../../utils/dom';
import { model, savedKey, savedStyle, applyStyle, applySavedStyle } from '../../core/preferences';

import { translationBlock } from '../../features/translation/renderer';
import { type ThemeManager } from '../../themes/manager';
import { soundOptions } from '../../features/verdict/settings';
import { shell } from '../styles/shell';
import translationCss from '../../features/translation/styles.css';
export function createSettings(theme: ThemeManager) {
  let closeSettings: (() => void) | null = null;
  let currentHost: HTMLElement | null = null;
  function settings(onTranslate: (() => void) | null, appearanceOnly = false) {
    if (closeSettings) closeSettings();
    const host = owned(make('div')),
      root = shell(host);
    const dlg = make('dialog');
    dlg.setAttribute('aria-labelledby', 'cfds-title');
    const hasKey = !!savedKey();
    const form = make('form');
    const title = make('h2', hasKey ? '翻译设置' : '连接 DeepSeek');
    title.id = 'cfds-title';
    const intro = make('p', '点击翻译时，当前正文会发送至 DeepSeek API，按账户用量计费。', 'muted');
    const keyLabel = make('label', 'API 密钥');
    keyLabel.htmlFor = 'cfds-key';
    const input = make('input');
    input.id = 'cfds-key';
    input.type = 'password';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = hasKey ? '已保存，留空沿用' : '粘贴 sk- 开头的密钥';
    const modelLabel = make('label', '翻译模型');
    modelLabel.htmlFor = 'cfds-model';
    const select = make('select');
    select.id = 'cfds-model';
    for (const [value, name] of [
      ['deepseek-flash', 'DeepSeek Flash'],
      ['deepseek-v4-pro', 'DeepSeek V4 Pro'],
    ])
      select.add(new Option(name, value));
    select.value = model();
    if (select.selectedIndex < 0) select.selectedIndex = 0;
    const themeOptions = make('fieldset', null, 'style-options');
    themeOptions.classList.add('theme-options');
    themeOptions.append(make('legend', '界面风格'));
    const currentTheme = theme.saved();
    for (const [id, caption] of theme.choices) {
      const radio = make('input');
      radio.type = 'radio';
      radio.name = 'cfds-theme';
      radio.value = id;
      radio.checked = id === currentTheme;
      const label = make('label');
      label.append(radio, caption);
      themeOptions.append(label);
    }
    const selectedTheme = () =>
      themeOptions.querySelector<HTMLInputElement>('input:checked')?.value || 'classic';
    const appearance = theme.editors(appearanceOnly);
    appearance.show(currentTheme);
    themeOptions.addEventListener('change', () => {
      appearance.show(selectedTheme());
      theme.preview(selectedTheme());
    });
    const styleOptions = make('fieldset', null, 'style-options');
    styleOptions.append(make('legend', '译文样式'));
    const currentStyle = savedStyle();
    function addStyleOption(name: keyof Style, caption: string) {
      const checkbox = make('input');
      checkbox.type = 'checkbox';
      checkbox.name = name;
      checkbox.checked = currentStyle[name];
      const label = make('label');
      label.append(checkbox, caption);
      styleOptions.append(label);
      return checkbox;
    }
    const bold = addStyleOption('bold', '文字加粗');
    const framed = addStyleOption('framed', '显示边框');
    const selectedStyle = () => ({ bold: bold.checked, framed: framed.checked });
    const preview = make('div', null, 'style-preview');
    const source = make('span', 'Print the minimum number of moves.');
    source.lang = 'en';
    const sample = translationBlock();
    sample.append('输出最少操作次数。');
    preview.append(make('span', '样式预览', 'preview-title'), source, sample);
    applyStyle(preview, currentStyle);
    styleOptions.addEventListener('change', () => applyStyle(preview, selectedStyle()));
    root.append(make('style', translationCss));
    const err = make('div', '', 'err');
    err.setAttribute('role', 'alert');
    const buttons = make('div', null, 'buttons');
    const save = button(onTranslate ? '保存并翻译' : '保存', 'primary');
    save.type = 'submit';
    const later = button(hasKey ? '取消' : '暂不设置');
    buttons.append(save);
    const justSave = button('仅保存');
    if (onTranslate) buttons.append(justSave);
    buttons.append(later);
    const sound = soundOptions();
    form.append(
      make('p', 'DeepSeek', 'eyebrow'),
      title,
      intro,
      keyLabel,
      input,
      modelLabel,
      select,
      themeOptions,
      ...appearance.sections,
      styleOptions,
      preview,
      sound.section,
      err,
      buttons,
    );
    if (hasKey) {
      const forget = button('清除密钥', 'forget');
      forget.addEventListener('click', () => {
        storage.delete(KEY);
        close();
      });
      form.append(forget);
    }
    root.append(dlg);
    dlg.append(form);
    document.body.append(host);
    let exitTimer: number | undefined;
    function close() {
      if (currentHost !== host) return;
      clearTimeout(exitTimer);
      input.value = '';
      appearance.dispose();
      theme.restore();
      theme.refresh();
      if (dlg.open) dlg.close();
      theme.unmount(host);
      host.remove();
      currentHost = null;
      closeSettings = null;
    }
    async function storeThen(translate: boolean) {
      if (save.disabled || form.inert || !dlg.open) return;
      const enteredKey = input.value.trim();
      const value = enteredKey || savedKey();
      if ((translate || enteredKey) && !/^sk-\S{5,}$/.test(value)) {
        err.textContent = '请输入以 sk- 开头的 DeepSeek API 密钥。';
        input.dispatchEvent(new Event('reveal'));
        input.focus();
        return;
      }
      save.disabled = justSave.disabled = true;
      try {
        if (sound.hasChanges()) {
          const sounds = await sound.readChanges();
          if (!sounds || !host.isConnected || !dlg.open || form.inert) {
            if (!sounds) sound.section.dispatchEvent(new Event('reveal'));
            return;
          }
          storage.set(SOUND_KEY, sounds);
        }
        try {
          appearance.save();
        } catch (error) {
          err.textContent = error instanceof Error ? error.message : '保存失败';
          err.scrollIntoView({ block: 'nearest' });
          return;
        }
        if (enteredKey) storage.set(KEY, enteredKey);
        storage.set(MODEL, select.value);
        storage.set(STYLE_KEY, selectedStyle());
        theme.persist(selectedTheme());
      } catch {
        err.textContent = '保存失败，请检查篡改猴的脚本存储。';
        return;
      } finally {
        save.disabled = justSave.disabled = false;
      }
      applySavedStyle();
      close();
      if (translate) onTranslate?.();
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      storeThen(!!onTranslate);
    });
    justSave.addEventListener('click', () => storeThen(false));
    // Give a mounted theme a chance to animate dismissal. Disposal stays synchronous.
    function dismiss() {
      if (dlg.hasAttribute('data-closing')) return;
      dlg.setAttribute('data-closing', '');
      const exit = dlg
        .getAnimations?.()
        .find((a) => 'animationName' in a && a.animationName === 'cfds-dialog-exit');
      if (!exit) return close();
      form.inert = true;
      // A paused background animation must never strand an inert modal.
      exitTimer = setTimeout(close, 300);
      exit.finished.then(close, close);
    }
    dlg.addEventListener('close', close, { once: true });
    later.addEventListener('click', dismiss);
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      dismiss();
    });
    currentHost = host;
    closeSettings = close;
    theme.mount(dlg, 'settings');
    dlg.showModal();
    if (appearanceOnly) {
      const section = appearance.sections.find((el) => !el.hidden);
      section?.querySelector('summary')?.focus();
      section?.scrollIntoView({ block: 'start' });
    } else (hasKey ? bold : input).focus();
  }

  return {
    open: settings,
    reconcile() {
      if (currentHost && !currentHost.isConnected) closeSettings?.();
    },
    isOpen: () => !!closeSettings,
    dispose: () => closeSettings?.(),
  };
}
