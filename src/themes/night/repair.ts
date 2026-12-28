import { own } from '../../utils/dom';

export function nightSurfaceRepair(protectedSurfaces: () => string | undefined) {
  const surface = 'data-cfds-night-surface',
    ink = 'data-cfds-night-ink',
    edge = 'data-cfds-night-edge';
  const marked = '[' + surface + '],[' + ink + '],[' + edge + ']';
  const excluded =
    '[' +
    own +
    '],img,picture,svg,math,canvas,video,iframe,script,style,template,.ace_editor,.monaco-editor';
  let enabled = false,
    timer: number;
  const pending = new Set<Element>();
  function neutralColor(value: string) {
    const parts = value.match(/[\d.]+/g)?.map(Number);
    if (!parts || parts.length < 3 || (parts[3] ?? 1) < 0.8) return null;
    const rgb = parts.slice(0, 3).map((n) => n / 255);
    if (Math.max(...rgb) - Math.min(...rgb) > 0.18) return null;
    return rgb.reduce((sum, channel, i) => sum + channel * [0.2126, 0.7152, 0.0722][i], 0);
  }
  function eligible(element: Node): element is Element {
    return element instanceof Element && !element.closest(excluded);
  }
  function repair(roots: Element[]) {
    const protectedSelector = protectedSurfaces();
    const elements = new Set<Element>();
    for (const root of roots) {
      if (!root.isConnected || !eligible(root)) continue;
      elements.add(root);
      root.querySelectorAll('*').forEach((element) => {
        if (eligible(element)) elements.add(element);
      });
    }
    // Read the site's current styles before marking fixes. Original inline styles stay intact.
    for (const element of elements) {
      element.removeAttribute(surface);
      element.removeAttribute(ink);
      element.removeAttribute(edge);
    }
    const fixes = [];
    for (const element of elements) {
      const css = getComputedStyle(element);
      if (css.display === 'none') continue;
      if (protectedSelector && element.matches(protectedSelector)) continue;
      const background = neutralColor(css.backgroundColor);
      const foreground = neutralColor(css.color);
      const border = ['Top', 'Right', 'Bottom', 'Left'].some(
        (side) =>
          parseFloat(css.getPropertyValue('border-' + side.toLowerCase() + '-width')) > 0 &&
          (neutralColor(css.getPropertyValue('border-' + side.toLowerCase() + '-color')) ?? 0) > 0.65,
      );
      if ((background ?? 0) > 0.65 || (foreground !== null && foreground < 0.57) || border) {
        fixes.push({
          element,
          background: (background ?? 0) > 0.65,
          foreground: foreground !== null && foreground < 0.57,
          muted: (foreground ?? 0) > 0.25,
          border,
        });
      }
    }
    for (const fix of fixes) {
      if (fix.background) fix.element.setAttribute(surface, '');
      if (fix.foreground) fix.element.setAttribute(ink, fix.muted ? 'muted' : 'text');
      if (fix.border) fix.element.setAttribute(edge, '');
    }
  }
  function queue(root: Node) {
    if (!eligible(root)) return;
    pending.add(root);
    clearTimeout(timer);
    timer = setTimeout(() => {
      // Only process outermost roots. Sibling nodes do not have to be compared pairwise.
      const roots = [...pending].filter((node) => {
        for (let parent = node.parentElement; parent; parent = parent.parentElement)
          if (pending.has(parent)) return false;
        return true;
      });
      pending.clear();
      if (enabled) repair(roots);
    }, 60);
  }
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (
        record.type === 'attributes' &&
        record.target instanceof Element &&
        record.target.getAttribute('data-cfds-glass') === 'nav'
      )
        continue;
      if (record.type === 'attributes') queue(record.target);
      else for (const node of record.addedNodes) if (node.nodeType === Node.ELEMENT_NODE) queue(node);
    }
  });
  return (on: boolean, force = false) => {
    if (on === enabled && !force) return;
    enabled = on;
    if (on) {
      repair([document.body]);
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['style', 'class', 'bgcolor', 'color', 'hidden'],
      });
    } else {
      observer.disconnect();
      clearTimeout(timer);
      pending.clear();
      for (const element of document.querySelectorAll(marked)) {
        element.removeAttribute(surface);
        element.removeAttribute(ink);
        element.removeAttribute(edge);
      }
    }
  };
}
