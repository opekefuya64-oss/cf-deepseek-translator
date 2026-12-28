export function illumination(el: HTMLElement, signal: AbortSignal) {
  let frame = 0,
    x: number,
    y: number;
  function render() {
    frame = 0;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    el.style.setProperty('--lg-x', (x - rect.left).toFixed(1) + 'px');
    el.style.setProperty('--lg-y', (y - rect.top).toFixed(1) + 'px');
    el.classList.add('lg-lit');
  }
  function move(e: PointerEvent) {
    if (e.pointerType === 'touch' && e.type !== 'pointerdown') return;
    x = e.clientX;
    y = e.clientY;
    if (!frame) frame = requestAnimationFrame(render);
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    el.classList.remove('lg-lit');
  }
  for (const type of ['pointermove', 'pointerdown'] as const)
    el.addEventListener(type, move, { passive: true, signal });
  for (const type of ['pointerleave', 'pointercancel']) el.addEventListener(type, reset, { signal });
  el.addEventListener(
    'pointerup',
    (e) => {
      if (e.pointerType === 'touch') reset();
    },
    { signal },
  );
  signal.addEventListener(
    'abort',
    () => {
      reset();
      el.style.removeProperty('--lg-x');
      el.style.removeProperty('--lg-y');
    },
    { once: true },
  );
}
