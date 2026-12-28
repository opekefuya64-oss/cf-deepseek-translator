import { storage } from '../../core/storage';
// One record per appearance. A single write keeps the picture and crop together.
export const palettes: Readonly<Record<string, string>> = {
  Mist: '#aac3de',
  Sage: '#9fc6be',
  Peach: '#e6b9ac',
  Midnight: '#253958',
  Frost: '#d2dbe7',
};
export const names: Readonly<Record<string, string>> = {
  Mist: '雾蓝',
  Sage: '青瓷',
  Peach: '杏粉',
  Midnight: '深蓝',
  Frost: '银灰',
};
export const presets = {
  immersive: '沉浸',
  balanced: '均衡',
  focus: '专注',
  lite: '低性能',
  custom: '自定义',
};
export const ranges: Record<string, [string, number, number, string?]> = {
  light: ['壁纸亮度', 40, 135],
  soft: ['壁纸模糊', 0, 22, 'px'],
  color: ['壁纸饱和度', 0, 165],
  veil: ['环境遮罩', 0, 70],
  clear: ['玻璃透明度', 5, 80],
  blur: ['玻璃模糊', 0, 24, 'px'],
  power: ['边缘折射', 0, 150],
  edge: ['边缘高光', 0, 100],
  depth: ['阴影强度', 0, 100],
  mix: ['色彩融合', 0, 100],
  read: ['题面与博客', 5, 48],
  code: ['代码区', 3, 36],
  table: ['数据表格', 5, 46],
  zoom: ['壁纸缩放', 100, 200],
};
export type Profile = ReturnType<typeof defaults> & Record<string, string | boolean | number>;
export function defaults(dark: boolean, preset = 'immersive') {
  const base = {
    preset,
    paper: dark ? 'Midnight' : 'Mist',
    photo: '',
    busy: false,
    solid: '#bcb2dc',
    fit: 'cover',
    pos: '50% 50%',
    zoom: 100,
    light: 100,
    soft: 0,
    color: 100,
    veil: 0,
    clear: 60,
    blur: 11,
    power: 100,
    edge: 76,
    depth: 54,
    mix: 62,
    read: dark ? 25 : 31,
    code: 16,
    table: 24,
    guard: true,
    shine: true,
    spring: true,
    lens: true,
    still: false,
  };
  if (preset === 'balanced')
    Object.assign(base, { clear: 46, read: 20, code: 11, table: 17, blur: 14, power: 70, veil: 24 });
  if (preset === 'focus')
    Object.assign(base, {
      clear: 24,
      read: 9,
      code: 6,
      table: 10,
      blur: 16,
      veil: 41,
      shine: false,
      still: true,
      lens: false,
    });
  if (preset === 'lite')
    Object.assign(base, {
      clear: 26,
      read: 14,
      code: 9,
      table: 12,
      blur: 0,
      soft: 0,
      veil: 32,
      shine: false,
      still: true,
      lens: false,
    });
  return base;
}
export const profileKey = (dark: boolean) =>
  dark ? ('cfds.glass.dark.v1' as const) : ('cfds.glass.light.v1' as const);
export const positions = ['50% 50%', '50% 0%', '50% 100%', '0% 50%', '100% 50%'];
export function profile(dark: boolean): Profile {
  const p: Profile = defaults(dark),
    raw = storage.get(profileKey(dark), null);
  if (!raw || typeof raw !== 'object') return p;
  for (const [key, [, min, max]] of Object.entries(ranges)) {
    if (Number.isFinite(raw[key])) p[key] = Math.min(max, Math.max(min, Math.round(Number(raw[key]))));
  }
  for (const key of Object.keys(p))
    if (typeof p[key] === 'boolean' && typeof raw[key] === 'boolean') p[key] = raw[key] as boolean;
  if (
    typeof raw.photo === 'string' &&
    raw.photo.length <= 1600000 &&
    raw.photo.length % 4 === 3 &&
    /^data:image\/jpeg;base64,\/9j\/[a-z0-9+/]+={0,2}$/i.test(raw.photo)
  )
    p.photo = raw.photo;
  if (typeof raw.solid === 'string' && /^#[a-f0-9]{6}$/i.test(raw.solid)) p.solid = raw.solid;
  if (
    typeof raw.paper === 'string' &&
    (Object.keys(palettes).includes(raw.paper) ||
      raw.paper === 'solid' ||
      (p.photo && raw.paper === 'local'))
  )
    p.paper = raw.paper;
  if (typeof raw.pos === 'string' && positions.includes(raw.pos)) p.pos = raw.pos;
  if (raw.fit === 'contain') p.fit = 'contain';
  if (typeof raw.preset === 'string' && Object.keys(presets).includes(raw.preset)) p.preset = raw.preset;
  return p;
}
