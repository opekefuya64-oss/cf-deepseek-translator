import { type Scope, isolate } from './lifecycle';
// Dispatch only the outermost newly attached subtrees in each mutation burst.
export function observePage(
  life: Scope,
  handlers: {
    reconcile: (records: MutationRecord[]) => void;
    scan: (root: Element) => void;
    controls: string;
    localize: (el: Element) => void;
    ignore: string;
  },
) {
  const observer = new MutationObserver((records) => {
    isolate('surfaces', () => handlers.reconcile(records));
    const roots = new Set<Element>(),
      controls = new Set<Element>();
    for (const record of records) {
      const base = record.target instanceof Element ? record.target : record.target.parentElement;
      const control = base?.closest(handlers.controls);
      if (control) controls.add(control);
      for (const node of record.addedNodes)
        if (node instanceof Element && node.isConnected && !node.closest(handlers.ignore)) roots.add(node);
    }
    for (const root of roots) {
      let parent = root.parentElement;
      while (parent && !roots.has(parent)) parent = parent.parentElement;
      if (parent) continue;
      if (root.matches(handlers.controls)) controls.add(root);
      root.querySelectorAll(handlers.controls).forEach((el) => controls.add(el));
      isolate('reading', () => handlers.scan(root));
    }
    controls.forEach((el) => isolate('localize', () => handlers.localize(el)));
  });
  life.observe(observer, document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['value', 'title', 'aria-label'],
  });
}
