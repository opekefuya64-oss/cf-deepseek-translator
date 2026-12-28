import { make } from '../../utils/dom';
import type { Scope } from '../../core/lifecycle';

// A short, deterministic wave. Stop after settling, resume only on interaction.
export function particles(banner: HTMLElement, scope: Scope) {
  const canvas = make('canvas');
  const context = canvas.getContext('2d');
  if (!context) return;
  const ctx = context;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = 760;
  canvas.height = 180;
  banner.append(canvas);
  const { signal } = scope;
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  const low = navigator.hardwareConcurrency <= 2 || (navigator.deviceMemory ?? 4) <= 2;
  let frame = 0,
    visible = !window.IntersectionObserver,
    start = 0,
    x = -500,
    y = 0;
  const points = Array.from({ length: low ? 52 : 118 }, (_, i) => {
    const t = i / (low ? 52 : 118),
      u = ((i * 37) % 41) / 41;
    return {
      x: t * 760,
      y: 90 + Math.sin(t * 6.6 + u * 0.8) * 48 + (u - 0.5) * 70,
      r: 1 + ((i * 17) % 11) * 0.22,
      speed: 2 + u * 5,
      alpha: 0.21 + u * 0.65,
    };
  });
  function paint(t: number) {
    ctx.clearRect(0, 0, 760, 180);
    const dark = document.documentElement.hasAttribute('data-cfds-night');
    const colors = dark
      ? ['#83afff', '#ff9f96', '#fbd070', '#81dab3']
      : ['#387af2', '#e84b37', '#e5a202', '#23a665'];
    const scale = 1 - 0.28 * Math.sin(t * Math.PI);
    points.forEach((p, i) => {
      const dx = p.x - x,
        dy = p.y - y;
      const push = Math.max(0, 1 - Math.hypot(dx, dy) / 118) ** 2;
      const drift = (1 - t) * Math.sin(t * p.speed + i);
      ctx.fillStyle = i % 3 ? (dark ? '#96bafa' : '#6589be') : colors[i % 4];
      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(
        390 + (p.x - 390) * scale + drift * 24 + dx * push,
        90 + (p.y - 90) * scale + drift * 17 + dy * push,
        p.r,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    });
  }
  function tick(now: number) {
    frame = 0;
    if (signal.aborted || !visible || document.hidden) return;
    const t = Math.min(1, Math.max(0, (now - start) / 1650));
    paint(t);
    if (t < 1) frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (signal.aborted || !visible || document.hidden) return;
    if (quiet.matches || low) {
      paint(1);
      return;
    }
    start = performance.now();
    frame = requestAnimationFrame(tick);
  }
  if (window.IntersectionObserver) {
    const observer = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    observer.observe(banner);
    scope.defer(() => observer.disconnect());
  }
  function point(e: PointerEvent) {
    if (quiet.matches || low || !visible || document.hidden) return;
    x = e.type === 'pointerleave' ? -500 : (e.offsetX * 760) / Math.max(canvas.clientWidth, 1);
    y = (e.offsetY * 180) / Math.max(canvas.clientHeight, 1);
    if (!frame) frame = requestAnimationFrame(tick);
  }
  canvas.addEventListener('pointermove', point, { signal, passive: true });
  canvas.addEventListener('pointerleave', point, { signal });
  document.addEventListener('visibilitychange', sync, { signal });
  quiet.addEventListener('change', sync, { signal });
  scope.defer(() => {
    cancelAnimationFrame(frame);
    canvas.width = canvas.height = 0;
    canvas.remove();
  });
  sync();
  return sync;
}
