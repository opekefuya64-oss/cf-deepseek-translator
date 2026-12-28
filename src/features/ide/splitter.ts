export function bindSplitter(
  splitter: HTMLElement,
  workspace: HTMLElement,
  leftPane: HTMLElement,
  signal: AbortSignal,
) {
  let pointer: number | undefined;
  let dragging = false;
  splitter.addEventListener(
    'pointerdown',
    (e) => {
      pointer = e.pointerId;
      dragging = true;
      splitter.classList.add('dragging');
      splitter.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  splitter.addEventListener(
    'pointermove',
    (e) => {
      if (!dragging) return;
      const rect = workspace.getBoundingClientRect();
      const pct = Math.max(22, Math.min(72, ((e.clientX - rect.left) / rect.width) * 100));
      leftPane.style.width = pct + '%';
    },
    { signal },
  );
  const endDrag = () => {
    dragging = false;
    splitter.classList.remove('dragging');
  };
  splitter.addEventListener('pointerup', endDrag, { signal });
  splitter.addEventListener('pointercancel', endDrag, { signal });

  signal.addEventListener(
    'abort',
    () => {
      if (pointer !== undefined && splitter.hasPointerCapture(pointer))
        splitter.releasePointerCapture(pointer);
      endDrag();
    },
    { once: true },
  );
}
