import { type Profile } from './config';
import { protectPhoto } from './wallpaper';
export function materials(p: Profile, dark: boolean, opaque: MediaQueryList) {
  const solid = opaque.matches,
    slow = p.preset === 'lite',
    busy = protectPhoto(p);
  const filter = (n: number) =>
    solid || slow || !n ? 'none' : 'blur(' + n + 'px) saturate(' + (100 + p.mix * 0.64) + '%)';
  const tint = dark ? '16,24,43' : '250,253,255';
  // Alpha floors bound the worst case even over pure black or white images.
  const panel = (clear: number, floor: number) =>
    'rgba(' + tint + ',' + (solid ? 1 : Math.max(1 - clear / 100, p.guard ? floor : 0.39)) + ')';
  const a = (solid ? 0 : p.edge / 100) * (dark ? 0.54 : 1),
    b = solid ? 0 : p.depth / 100;
  const props = {
    crystal: panel(p.clear + 4, 0.35),
    regular: panel(p.clear * 0.7, dark ? 0.64 : 0.58),
    read: panel(p.read, busy ? 0.82 : dark ? 0.71 : 0.65),
    table: panel(p.table, busy ? 0.84 : dark ? 0.74 : 0.69),
    code: panel(p.code, busy ? 0.89 : 0.8),
    tint: panel(p.clear + 9, 0.29),
    core: panel(p.clear + 10, 0.27),
    modal: panel(p.clear * 0.28, 0.8),
    rim: 'rgba(255,255,255,' + a + ')',
    edge: 'rgba(255,255,255,' + a + ')',
    sheen: 'rgba(255,255,255,' + a * 0.58 + ')',
    catch: 'rgba(255,255,255,' + a * 0.78 + ')',
    shade: 'rgba(13,28,56,' + b * (dark ? 0.6 : 0.25) + ')',
    shadow:
      '0 1px 3px rgba(6,23,69,' +
      b * 0.12 +
      '),0 12px 32px -12px rgba(10,26,69,' +
      b * (dark ? 0.76 : 0.4) +
      ')',
    frame: 'var(--lg-shadow),inset 0 1px 1px var(--lg-rim),inset 0 -1px 1px var(--lg-shade)',
    filter: filter(p.blur),
    deep: filter(p.blur * 1.4),
    frost: (slow ? 0 : p.blur * 0.22) + 'px',
    boost: 100 + p.mix * 0.65 + '%',
    halo: 'linear-gradient(148deg,var(--lg-sheen),transparent 18%,transparent 82%,var(--lg-sheen))',
    stripe: dark ? '#b8d3ff0e' : '#7498c611',
    hover: dark ? '#74c7ff2c' : '#3399ff21',
    wash: p.mix * 0.22 + '%',
  };
  return (
    'html:root[data-cfds-theme="liquid"]{' +
    Object.entries(props)
      .map(([k, v]) => '--lg-' + k + ':' + v)
      .join(';') +
    '}'
  );
}
