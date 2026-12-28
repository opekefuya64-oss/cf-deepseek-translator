export const optics = { rim: 14, index: 1.46, thickness: 15, cacheSize: 10, maxPixels: 300000 };
// Rounded rectangle = the inner rectangle swept by a circle of radius r.
// Sample towards its centre along the inward normal. The flat core is neutral.
// Only the refractive index affects this curve. All rounded rectangles share it.
const profile = new Float32Array(129);
for (let i = 0; i <= 128; ++i) {
  // Rounded shoulder, Snell refraction from air into glass.
  const sin = 1 - (i / 128) ** 1.55;
  const bend = Math.asin(sin) - Math.asin(sin / optics.index);
  profile[i] = (127 * Math.tan(bend)) / Math.tan(Math.acos(1 / optics.index));
}
export function mapPixels(w: number, h: number, r: number, data: Uint8ClampedArray) {
  const rim = Math.min(optics.rim, r);
  for (let y = 0, k = 0; y < h; ++y) {
    const ny = Math.max(r - y - 0.5, 0) - Math.max(y + 0.5 - h + r, 0);
    for (let x = 0; x < w; ++x, k += 4) {
      const nx = Math.max(r - x - 0.5, 0) - Math.max(x + 0.5 - w + r, 0);
      const len = Math.sqrt(nx * nx + ny * ny);
      const d = r - len;
      const a = d < rim && len > 0 ? profile[Math.max(0, Math.round((128 * d) / rim))] / len : 0;
      data[k] = 128 + nx * a;
      data[k + 1] = 128 + ny * a;
      data[k + 3] = 255;
    }
  }
}
export function createMaps() {
  const maps = new Map<string, string>();

  function displacement(w: number, h: number, r: number) {
    const key = [w, h, r].join('/');
    if (maps.has(key)) return maps.get(key)!;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const pixels = ctx.createImageData(w, h);
    mapPixels(w, h, r, pixels.data);
    ctx.putImageData(pixels, 0, 0);
    const url = canvas.toDataURL('image/png');
    if (maps.size >= optics.cacheSize) maps.delete(maps.keys().next().value!);
    maps.set(key, url);
    return url;
  }
  return { displacement, clear: () => maps.clear() };
}
