import type { ThemeEditor } from '../types';
import { storage } from '../../core/storage';
import { make, button } from '../../utils/dom';
import {
  palettes,
  names,
  presets,
  ranges,
  type Profile,
  defaults,
  profileKey,
  positions,
  profile,
} from './config';
import { wallpaper } from './wallpaper';
import { compress } from './imageProcessor';
export function editor(
  open: boolean,
  isNight: () => boolean,
  setDraft: (value: { dark: boolean; p: Profile } | null) => void,
  refresh: () => void,
): ThemeEditor {
  const dark = isNight(),
    key = profileKey(dark);
  const original = profile(dark),
    p: Profile = { ...original };
  const section = make('details', null, 'lg-prefs');
  const summary = make('summary', 'Liquid Glass 外观 · ' + (dark ? '深色' : '浅色'));
  const note = make('div', '', 'lg-note');
  note.setAttribute('role', 'status');
  section.append(summary);
  section.open = !!open;
  let revision = 0,
    pending = false,
    changed = false,
    frame = 0,
    disposed = false;
  const inputs = new Map<string, { input: HTMLInputElement | HTMLSelectElement; out?: HTMLElement }>(),
    swatches = new Map<string, HTMLButtonElement>();
  function group(label: string) {
    const block = make('details');
    block.append(make('summary', label));
    section.append(block);
    return block;
  }
  function row(parent: HTMLElement, label: string, input: HTMLElement) {
    const line = make('label', null, 'lg-row');
    line.append(make('span', label), input);
    parent.append(line);
    return line;
  }
  function select(parent: HTMLElement, name: string, label: string, values: Record<string, string>) {
    const input = make('select');
    for (const [v, title] of Object.entries(values)) input.add(new Option(title, v));
    row(parent, label, input);
    bind(name, input);
  }
  function bind(name: string, input: HTMLInputElement | HTMLSelectElement, out?: HTMLElement) {
    input.dataset.lg = name;
    inputs.set(name, { input, out });
    input.addEventListener('input', () => {
      if (name === 'preset' && input.value !== 'custom') {
        Object.assign(p, defaults(dark, input.value), {
          photo: p.photo,
          busy: p.busy,
          paper: p.paper,
          solid: p.solid,
          pos: p.pos,
          fit: p.fit,
          zoom: p.zoom,
        });
      } else {
        p[name] =
          input instanceof HTMLInputElement && input.type === 'checkbox'
            ? input.checked
            : input instanceof HTMLInputElement && input.type === 'range'
              ? input.valueAsNumber
              : input.value;
        if (!['preset', 'pos', 'fit', 'zoom'].includes(name)) p.preset = 'custom';
      }
      render(true);
    });
  }
  function sliders(parent: HTMLElement, names: string[]) {
    for (const name of names) {
      const [label, min, max] = ranges[name];
      const input = make('input');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      const line = row(parent, label, input),
        out = make('span', null, 'lg-num');
      line.append(out);
      bind(name, input, out);
    }
  }
  function switches(parent: HTMLElement, items: Record<string, string>) {
    for (const [name, label] of Object.entries(items)) {
      const input = make('input');
      input.type = 'checkbox';
      row(parent, label, input);
      bind(name, input);
    }
  }
  select(section, 'preset', '材质预设', presets);
  const strip = make('div', null, 'lg-strip'),
    local = button('本地', 'lg-local');
  const preview = wallpaper();
  preview.host.className = 'lg-preview';
  section.append(preview.host, strip);
  function stopRead() {
    ++revision;
    pending = false;
    note.textContent = '';
  }
  for (const name of [...Object.keys(palettes), 'local']) {
    const btn = name === 'local' ? local : button(names[name]);
    btn.dataset.paper = name;
    if (name !== 'local') btn.style.setProperty('--paper', palettes[name]);
    btn.addEventListener('click', () => {
      stopRead();
      p.paper = name;
      render(true);
    });
    strip.append(btn);
    swatches.set(name, btn);
  }
  const custom = make('input');
  custom.type = 'color';
  custom.dataset.lg = 'solid';
  const colorRow = row(section, '自选纯色', custom);
  const apply = button('使用此色');
  apply.addEventListener('click', () => {
    stopRead();
    p.paper = 'solid';
    render(true);
  });
  colorRow.append(apply);
  custom.addEventListener('input', () => {
    stopRead();
    p.solid = custom.value;
    p.paper = 'solid';
    render(true);
  });
  const actions = make('div', null, 'lg-actions');
  const file = make('input');
  file.type = 'file';
  file.accept = 'image/jpeg,image/png,image/webp';
  file.hidden = true;
  const pick = button('本地图片'),
    del = button('删除图片'),
    reset = button('默认壁纸'),
    all = button('恢复默认值');
  pick.className = 'lg-pick';
  del.className = 'lg-delete';
  all.className = 'lg-reset';
  pick.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const img = file.files?.[0];
    file.value = '';
    if (!img) return;
    const token = ++revision;
    pending = true;
    note.textContent = '正在本地处理图片…';
    try {
      const { photo, busy } = await compress(img);
      if (token !== revision) return;
      p.photo = photo;
      p.busy = busy;
      p.paper = 'local';
      note.textContent = '已生成预览，保存后生效。';
      render(true);
    } catch (e) {
      if (token === revision)
        note.textContent = e instanceof Error ? e.message : '图片处理失败，请换一张图片。';
    } finally {
      if (token === revision) pending = false;
    }
  });
  del.addEventListener('click', () => {
    stopRead();
    p.photo = '';
    p.busy = false;
    if (p.paper === 'local') p.paper = defaults(dark).paper;
    render(true);
  });
  reset.addEventListener('click', () => {
    stopRead();
    const d: Profile = defaults(dark);
    for (const k of ['paper', 'pos', 'fit', 'zoom', 'light', 'soft', 'color', 'veil']) p[k] = d[k];
    p.preset = 'custom';
    render(true);
  });
  all.addEventListener('click', () => {
    stopRead();
    Object.assign(p, defaults(dark));
    render(true);
  });
  actions.append(pick, file, del, reset, all);
  section.append(
    actions,
    note,
    make(
      'div',
      'JPEG / PNG / WebP · 最大 12 MB，仅保存在脚本存储中。恢复默认值会清除本模式图片。',
      'lg-tip',
    ),
  );
  const paper = group('背景与裁切');
  select(paper, 'fit', '显示方式', { cover: '铺满裁切', contain: '完整显示' });
  select(
    paper,
    'pos',
    '对齐位置',
    Object.fromEntries(positions.map((v, i) => [v, ['居中', '顶部', '底部', '左侧', '右侧'][i]])),
  );
  sliders(paper, ['zoom', 'light', 'soft', 'color', 'veil']);
  sliders(group('玻璃材质'), ['clear', 'blur', 'power', 'edge', 'depth', 'mix']);
  const text = group('内容透明度与对比度');
  sliders(text, ['read', 'table', 'code']);
  switches(text, { guard: '自动对比度保护' });
  text.append(
    make('div', '开启后限制过高的透明度。纹理密集的图片会自动柔化，低性能模式改用遮罩。', 'lg-tip'),
  );
  switches(group('动效与折射'), {
    shine: '指针高光',
    spring: '弹性动画',
    lens: '光学折射',
    still: '减少动态效果',
  });
  function render(dirty: boolean) {
    if (disposed) return;
    changed ||= dirty;
    for (const [name, { input, out }] of inputs) {
      if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = !!p[name];
      else input.value = String(p[name]);
      if (out) out.textContent = String(p[name]) + (ranges[name][3] || '%');
    }
    for (const [id, btn] of swatches) btn.setAttribute('aria-pressed', String(p.paper === id));
    pick.textContent = p.photo ? '更换图片' : '选择图片';
    del.hidden = local.hidden = !p.photo;
    local.style.setProperty('--paper', 'var(--lg-blue)');
    custom.value = p.solid;
    apply.textContent = p.paper === 'solid' ? '已使用' : '使用此色';
    apply.setAttribute('aria-pressed', String(p.paper === 'solid'));
    for (const k of ['zoom', 'fit', 'pos', 'soft'])
      inputs.get(k)!.input.closest('label')!.hidden = p.paper !== 'local';
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (section.hidden || disposed) return;
        preview.paint(p, dark);
        refresh();
      });
  }
  return {
    section,
    show(on: boolean) {
      section.hidden = !on;
      if (!on) stopRead();
      setDraft(on ? { dark, p } : null);
      if (on) render(false);
    },
    save() {
      if (section.hidden) return;
      if (pending) throw Error('图片仍在处理中，请稍后保存。');
      if (!changed) return;
      if (JSON.stringify(profile(dark)) !== JSON.stringify(original))
        throw Error('另一页面已更改外观，请取消后重新打开设置。');
      try {
        storage.set(key, { ...p });
        if (JSON.stringify(profile(dark)) !== JSON.stringify(p)) throw Error();
      } catch {
        throw Error('壁纸或外观未能保存，请检查脚本存储空间，或选择更小的图片。');
      }
      Object.assign(original, p);
      changed = false;
    },
    dispose() {
      disposed = true;
      stopRead();
      cancelAnimationFrame(frame);
      setDraft(null);
    },
  };
}
