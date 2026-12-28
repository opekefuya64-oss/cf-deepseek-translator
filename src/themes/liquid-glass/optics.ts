import { optics, type createMaps } from './displacement';
function svgNode(name: string, attrs: Record<string, string | number>) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}
export function lensFor(
  el: HTMLElement,
  root: HTMLElement | ShadowRoot,
  signal: AbortSignal,
  displacement: ReturnType<typeof createMaps>['displacement'],
  power: () => number,
  serial: number,
) {
  if (
    !window.CSS?.supports ||
    !window.ResizeObserver ||
    !window.SVGFEDisplacementMapElement ||
    !CSS.supports('backdrop-filter', 'url(#lens)') ||
    !/Chrom(e|ium)\//.test(navigator.userAgent) ||
    navigator.hardwareConcurrency <= 2 ||
    (navigator.deviceMemory ?? 4) <= 2 ||
    matchMedia('(forced-colors: active), (prefers-reduced-transparency: reduce)').matches
  )
    return;
  const id = 'cfds-lens-' + serial;
  const svg = svgNode('svg', {
    width: 0,
    height: 0,
    'aria-hidden': 'true',
    style: 'position:absolute;pointer-events:none',
  });
  const filter = svgNode('filter', {
    id,
    x: 0,
    y: 0,
    width: '100%',
    height: '100%',
    'color-interpolation-filters': 'sRGB',
  });
  const image = svgNode('feImage', {
    x: 0,
    y: 0,
    width: '100%',
    height: '100%',
    preserveAspectRatio: 'none',
    result: 'map',
  });
  const offset = svgNode('feDisplacementMap', {
    in: 'SourceGraphic',
    in2: 'map',
    xChannelSelector: 'R',
    yChannelSelector: 'G',
    scale: 2 * optics.thickness,
  });
  filter.append(image, offset);
  svg.append(filter);
  root.append(svg);
  let timer: number,
    revision = 0,
    last = '',
    strength = 0;
  const setPower = () => offset.setAttribute('scale', String((strength * power()) / 100));
  const clear = () => el.style.removeProperty('--lg-lens');
  image.addEventListener(
    'error',
    () => {
      last = '';
      clear();
    },
    { signal },
  );
  async function update() {
    if (signal.aborted || !el.isConnected) return;
    const rect = el.getBoundingClientRect();
    const w = Math.ceil(rect.width),
      h = Math.ceil(rect.height);
    const r = Math.min(w / 2, h / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius));
    if (!r || w * h > optics.maxPixels) {
      last = '';
      clear();
      return;
    }
    if (last === [w, h, r].join('/')) {
      el.style.setProperty('--lg-lens', 'url(#' + id + ')');
      return;
    }
    const current = revision;
    try {
      const url = displacement(w, h, r);
      // Verify data: images are permitted before switching away from CSS frost.
      const bitmap = new Image();
      bitmap.src = url;
      await bitmap.decode();
      if (signal.aborted || current !== revision || !el.isConnected) return;
      // Percent sizing of feImage can resolve against a zero-size SVG viewport.
      image.setAttribute('width', String(w));
      image.setAttribute('height', String(h));
      strength = 2 * Math.min(optics.thickness, r * 0.75);
      setPower();
      image.setAttribute('href', url);
      el.style.setProperty('--lg-lens', 'url(#' + id + ')');
      last = [w, h, r].join('/');
    } catch {
      if (!signal.aborted && current === revision) clear();
    }
  }
  const observer = new ResizeObserver(() => {
    ++revision;
    clearTimeout(timer);
    if (!last) update();
    else {
      // Stale maps would leave a displaced strip along the newly exposed edge.
      clear();
      timer = setTimeout(update, 90);
    }
  });
  observer.observe(el, { box: 'border-box' });
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timer);
      observer.disconnect();
      clear();
      svg.remove();
    },
    { once: true },
  );
  return setPower;
}
