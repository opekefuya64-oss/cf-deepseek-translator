import type { Scope } from '../../core/lifecycle';
import { make, button } from '../../utils/dom';
import { particles } from './particles';

export function settings(dialog: HTMLElement, life: Scope) {
  const form = dialog.querySelector('form')!;
  const sound = form.querySelector<HTMLDetailsElement>('.sound-options')!;
  const wasOpen = sound.open;
  const nav = make('nav', null, 'ag-sections');
  nav.setAttribute('aria-label', '设置分类');
  const brand = make('div', null, 'ag-brand');
  brand.append(make('strong', 'Antigravity'), make('span', '工作区设置'));
  const exit = button('关闭', 'ag-close');
  exit.title = '关闭设置';
  exit.addEventListener(
    'click',
    () => form.querySelector<HTMLButtonElement>('.buttons button:last-child')!.click(),
    { signal: life.signal },
  );
  brand.append(exit);
  form.prepend(brand, nav);
  const choices = form.querySelectorAll<HTMLLabelElement>('.theme-options label');
  choices.forEach((label) => {
    const demo = make('span', null, 'ag-demo');
    demo.setAttribute('aria-hidden', 'true');
    demo.append(make('i'), make('i'), make('i'));
    label.prepend(demo);
  });
  const sections = [
    ['look', '外观', '.style-options,.style-preview'],
    ['model', '翻译与模型', 'h2,.muted,label,#cfds-key,#cfds-model,.forget'],
    ['sound', '评测音效', '.sound-options'],
  ];
  function show(id: string) {
    form.dataset.agSection = id;
    for (const child of nav.children)
      child.setAttribute('aria-pressed', String((child as HTMLElement).dataset.id === id));
    if (id === 'sound') sound.open = true;
    form.scrollTop = 0;
  }
  for (const [id, label, selector] of sections) {
    const item = button(label);
    item.dataset.id = id;
    nav.append(item);
    item.addEventListener('click', () => show(id), { signal: life.signal });
    for (const el of form.children) if (el.matches(selector)) (el as HTMLElement).dataset.agGroup = id;
  }
  for (const [selector, id] of [
    ['#cfds-key', 'model'],
    ['.sound-options', 'sound'],
  ]) {
    form.querySelector(selector)!.addEventListener('reveal', () => show(id), { signal: life.signal });
  }
  show(!form.querySelector('.forget') && !(dialog as HTMLDialogElement).open ? 'model' : 'look');
  life.defer(() => {
    nav.remove();
    brand.remove();
    sound.open = wasOpen;
    delete form.dataset.agSection;
    for (const el of form.children) delete (el as HTMLElement).dataset.agGroup;
    choices.forEach((label) => label.querySelector('.ag-demo')?.remove());
  });
  return particles(brand, life);
}
