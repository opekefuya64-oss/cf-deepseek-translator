import { palettes, type Profile } from './config';
// Decode only our own re-encoded JPEG. A canvas also works with a restrictive img-src.
function drawPhoto(canvas: HTMLCanvasElement, src: string) {
  let binary;
  try {
    binary = atob(src.slice(src.indexOf(',') + 1));
  } catch {
    canvas.remove();
    return;
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; ++i) bytes[i] = binary.charCodeAt(i);
  createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }))
    .then((bitmap) => {
      try {
        if (!canvas.isConnected) return;
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
      } finally {
        bitmap.close();
      }
    })
    .catch(() => canvas.remove());
}
export function protectPhoto(p: Profile) {
  return p.guard && p.paper === 'local' && p.busy;
}
export function wallpaper() {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.setAttribute('data-cfds-v1', '');
  host.setAttribute('data-cfds-wall', '');
  const root = host.attachShadow({ mode: 'closed' });
  const layer = document.createElement('div'),
    mask = document.createElement('div');
  root.append(layer, mask);
  let picture: string | undefined, paper: string | undefined;
  return {
    host,
    paint(p: Profile, dark: boolean) {
      // Do not expose a selected file, its name or a data URL in page CSS.
      const fill =
        p.paper === 'solid' ? p.solid : palettes[p.paper] || (dark ? palettes.Midnight : palettes.Frost);
      host.style.cssText =
        'position:fixed;inset:0;pointer-events:none;z-index:-1;overflow:hidden;display:block;contain:strict;background:' +
        fill;
      const soft =
        p.paper === 'local' ? Math.max(p.soft, protectPhoto(p) && p.preset !== 'lite' ? 10 : 0) : 0;
      const margin = soft * 2;
      layer.style.cssText =
        'position:absolute;inset:-' +
        margin +
        'px;transform-origin:' +
        p.pos +
        ';transform:scale(' +
        p.zoom / 100 +
        ');filter:brightness(' +
        p.light +
        '%) saturate(' +
        p.color +
        '%) blur(' +
        soft +
        'px)';
      if (picture !== p.photo || paper !== p.paper) {
        layer.replaceChildren();
        paper = p.paper;
        picture = p.photo;
        if (paper === 'local' && picture) {
          const canvas = document.createElement('canvas');
          layer.append(canvas);
          drawPhoto(canvas, picture);
        }
      }
      if (p.paper !== 'local') {
        layer.style.transform = 'none';
        if (p.light === 100 && p.color === 100) layer.style.filter = 'none';
      }
      if (layer.firstChild instanceof HTMLElement) {
        layer.style.background = dark ? '#121b34' : '#dfebfa';
        layer.firstChild.style.cssText =
          'display:block;width:100%;height:100%;object-fit:' + p.fit + ';object-position:' + p.pos;
      } else layer.style.background = fill;
      mask.style.cssText =
        'position:absolute;inset:0;background:' +
        (dark ? '#050b20' : '#f0f6ff') +
        ';opacity:' +
        Math.max(
          p.veil,
          protectPhoto(p) ? (p.preset === 'lite' ? 54 : 26) : p.guard && p.paper === 'local' ? 15 : 0,
        ) /
          100;
    },
  };
}
