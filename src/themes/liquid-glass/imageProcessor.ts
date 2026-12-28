// Reject oversized rasters before the browser allocates a decoded bitmap.
export function dimensions(bytes: Uint8Array, type: string) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (i: number) => String.fromCharCode(...bytes.subarray(i, i + 4));
  if (
    type === 'image/png' &&
    view.getUint32(0) === 0x89504e47 &&
    view.getUint32(4) === 0x0d0a1a0a &&
    tag(12) === 'IHDR'
  ) {
    return [view.getUint32(16), view.getUint32(20)];
  }
  if (type === 'image/webp' && tag(0) === 'RIFF' && tag(8) === 'WEBP') {
    if (tag(12) === 'VP8X') return [24, 27].map((i) => (view.getUint32(i - 1, true) >>> 8) + 1);
    if (tag(12) === 'VP8 ') return [26, 28].map((i) => view.getUint16(i, true) & 16383);
    if (tag(12) === 'VP8L' && bytes[20] === 47) {
      const size = view.getUint32(21, true);
      return [(size & 16383) + 1, ((size >>> 14) & 16383) + 1];
    }
  }
  if (type === 'image/jpeg' && view.getUint16(0) === 0xffd8) {
    let i = 2;
    while (i + 8 < bytes.length && bytes[i] === 255) {
      while (bytes[i] === 255) ++i;
      const marker = bytes[i++],
        size = view.getUint16(i);
      if (size < 2 || marker === 0xda || marker === 0xd9) break;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return [view.getUint16(i + 5), view.getUint16(i + 3)];
      }
      i += size;
    }
  }
  return [0, 0];
}

export async function compress(file: File) {
  if (file.size > 12 * 1024 * 1024) throw Error('图片超过 12 MB，请选择较小的文件。');
  let width, height;
  try {
    const header = new Uint8Array(await file.slice(0, 1024 * 1024).arrayBuffer());
    [width, height] = dimensions(header, file.type);
  } catch {}
  if (!width || !height) throw Error('请选择有效的 JPEG、PNG 或 WebP 图片。');
  if (width * height > 48000000 || Math.max(width, height) > 16384)
    throw Error('图片过大，请使用 4800 万像素、单边 16384 以内的图片。');
  let image;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw Error('图片解码失败，请更换文件。');
  }
  const canvas = document.createElement('canvas');
  try {
    if (!image.width || !image.height || image.width * image.height > 48000000)
      throw Error('请使用 4800 万像素以内的图片。');
    let ratio = Math.min(1, 2048 / Math.max(image.width, image.height));
    // A single small sample detects busy backgrounds even when their average is neutral.
    canvas.width = 96;
    canvas.height = 54;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0, 96, 54);
    const data = ctx.getImageData(0, 0, 96, 54).data;
    let edges = 0;
    for (let i = 96 * 4; i < data.length; i += 4) {
      const delta = (j: number) =>
        Math.abs(data[i] - data[j]) +
        Math.abs(data[i + 1] - data[j + 1]) +
        Math.abs(data[i + 2] - data[j + 2]);
      if (delta(i - 4) > 185 || delta(i - 384) > 185) ++edges;
    }
    const busy = edges > 96 * 54 * 0.22;
    for (const quality of [0.87, 0.76, 0.66]) {
      canvas.width = Math.max(1, Math.round(image.width * ratio));
      canvas.height = Math.max(1, Math.round(image.height * ratio));
      ctx.fillStyle = '#cddbf3';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const photo = canvas.toDataURL('image/jpeg', quality);
      if (photo.startsWith('data:image/jpeg;base64,') && photo.length <= 1600000) return { photo, busy };
      ratio *= 0.8;
    }
    throw Error('图片压缩后仍过大，请降低分辨率。');
  } finally {
    image.close();
    canvas.width = canvas.height = 0;
  }
}
