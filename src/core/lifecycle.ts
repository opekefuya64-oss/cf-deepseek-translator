export class Scope {
  private controller = new AbortController();
  readonly signal = this.controller.signal;
  private cleanups = new Set<() => void>();
  defer(action: () => void) {
    if (this.signal.aborted) action();
    else this.cleanups.add(action);
    return () => this.cleanups.delete(action);
  }
  observe(observer: MutationObserver, root: Node, options: MutationObserverInit) {
    observer.observe(root, options);
    this.defer(() => observer.disconnect());
  }
  dispose() {
    if (this.signal.aborted) return;
    this.controller.abort();
    for (const action of [...this.cleanups].reverse()) isolate('cleanup', action);
    this.cleanups.clear();
  }
}
// Only report a static component identifier. Never log request or storage contents.
export function isolate(id: string, action: () => void) {
  try {
    action();
  } catch {
    console.warn('[cfds]', id, 'unavailable');
  }
}
export class Features {
  private active = new Map<string, Scope>();
  mount(id: string, initialize: (scope: Scope) => void, enabled = true) {
    if (!enabled || this.active.has(id)) return;
    const scope = new Scope();
    this.active.set(id, scope);
    try {
      initialize(scope);
    } catch {
      this.stop(id);
      console.warn('[cfds]', id, 'unavailable');
    }
  }
  stop(id: string) {
    const scope = this.active.get(id);
    this.active.delete(id);
    scope?.dispose();
  }
  dispose() {
    for (const id of [...this.active.keys()].reverse()) this.stop(id);
  }
}
export function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('已取消', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, ms);
    function cancel() {
      clearTimeout(timer);
      reject(new DOMException('已取消', 'AbortError'));
    }
    signal.addEventListener('abort', cancel, { once: true });
  });
}
