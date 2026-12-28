import { Scope } from '../../core/lifecycle';
import { own, owned, make, button } from '../../utils/dom';
import { model, savedKey } from '../../core/preferences';
import { problemContext, submitProblemLink } from '../../platform/codeforces/routes';
import { luoguProblemControl } from './luogu';
import { type ReadingKind, type Row } from '../../features/translation/types';
import { readRows, sameRows } from '../../features/translation/extractor';
import { translateRows } from '../../features/translation/service';
import { clipboardText, copyButton } from '../../features/clipboard/index';
import { renderTranslation } from '../../features/translation/renderer';
import { type createIde } from '../../features/ide/index';
import { type SurfacePort } from '../../themes/types';
import { shell } from '../styles/shell';
import { type createSettings } from '../settings/index';
export function createReading(
  theme: SurfacePort,
  settings: ReturnType<typeof createSettings>['open'],
  openIdeMode: ReturnType<typeof createIde>['open'],
) {
  const installed = new WeakMap<Element, HTMLElement>();
  const active = new Map<Element, () => void>();
  const readingTargets = '.problem-statement,.topic,.comments .comment-content';
  let firstOffered = false;
  function mount(target: Element) {
    if (
      installed.get(target)?.isConnected ||
      target.closest(
        'form,[contenteditable]:not([contenteditable="false"]),pre,code,#sidebar,[' + own + ']',
      )
    )
      return;
    const kind = target.matches('.problem-statement')
      ? 'problem'
      : target.matches('.topic')
        ? 'blog'
        : 'comment';
    // Editorials sometimes embed entire problem statements inside their own text.
    if (kind === 'problem' && target.parentElement?.closest('.topic,.comment-content,.problem-statement'))
      return;
    if (
      kind === 'blog' &&
      target.parentElement?.closest('.topic,.comments,.problem-statement,.ttypography')
    )
      return;
    if (kind !== 'problem' && /\/blog\/(?:new|edit|entry\/\d+\/edit)(?:\/|$)/.test(location.pathname))
      return;
    active.get(target)?.();
    // Discussion threads can have hundreds of replies. Build their full toolbars only on demand.
    if (kind === 'comment') {
      const launch = owned(button('翻译', 'cfds-comment-launch'));
      installed.set(target, launch);
      target.prepend(launch);
      launch.addEventListener(
        'click',
        () => {
          launch.remove();
          const start = createToolbar(target, kind);
          start();
        },
        { once: true },
      );
    } else {
      createToolbar(target, kind);
    }
  }
  function createToolbar(target: Element, kind: ReadingKind) {
    const name = { problem: '题面', blog: '博文', comment: '评论' }[kind];
    const host = owned(make('div'));
    const root = shell(host);
    const bar = make('div', null, 'toolbar');
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'CF 双语' + name);
    const status = make('span', '', 'status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const action = '翻译';
    const translate = button(action, 'primary'),
      configure = button('设置', 'config-btn'),
      stop = button('取消');
    stop.hidden = true;
    stop.dataset.cancel = '';
    const actions = make('div', null, 'actions');
    actions.append(translate, stop);
    const state: { busy: boolean; panel: HTMLElement | null; source: Row[] } = {
      busy: false,
      panel: null,
      source: [],
    };
    const scope = new Scope();
    installed.set(target, host);
    active.set(target, () => {
      scope.dispose();
      theme.unmount(host);
      host.remove();
      state.panel?.remove();
      installed.delete(target);
      active.delete(target);
    });
    const visiblePanel = () => target.contains(state.panel) && !state.panel!.hidden;
    if (kind === 'problem') {
      const problem = problemContext(location.pathname);
      if (problem) {
        actions.append(submitProblemLink(problem));
        const ideBtn = button('IDE', 'ide-btn');
        ideBtn.title = '进入分屏 IDE 模式（编写代码、试运行样例并提交）';
        ideBtn.addEventListener('click', () =>
          openIdeMode(problem, target, () => (target.contains(state.panel) ? state.panel : null), start, {
            status,
            stop,
          }),
        );
        actions.append(ideBtn);
        const luogu = luoguProblemControl(problem);
        if (luogu) actions.append(luogu);
      }
      const copyProblem = copyButton('复制题目', () => {
        const source = clipboardText(target);
        return visiblePanel() ? [source, clipboardText(state.panel!)].join('\n\n') : source;
      });
      copyProblem.title = '复制完整题面和当前显示的中文版';
      actions.append(copyProblem);
    }
    const copyChinese = copyButton('复制译文', () => (visiblePanel() ? clipboardText(state.panel!) : ''));
    copyChinese.title = '复制译文';
    copyChinese.hidden = true;
    actions.append(copyChinese, configure);
    bar.append(make('span', '双语' + name, 'brand'), status, actions);
    root.append(bar);
    if (kind === 'comment') target.prepend(host);
    else target.before(host);
    theme.mount(bar, kind);
    function display(on: boolean) {
      if (!state.busy) bar.dataset.phase = 'ready';
      state.panel!.hidden = !on;
      copyChinese.hidden = !on;
      translate.textContent = on ? '隐藏译文' : '显示译文';
      translate.setAttribute('aria-pressed', String(on));
    }
    async function start(parent?: AbortSignal) {
      if (state.busy || scope.signal.aborted || parent?.aborted) return;
      const rows = readRows(target, kind);
      if (state.panel) {
        // Feed entries may expand or replace their preview in-place after translation.
        if (target.contains(state.panel) && sameRows(rows, state.source)) {
          display(state.panel.hidden);
          return;
        }
        state.panel.remove();
        state.panel = null;
        copyChinese.hidden = true;
      }
      const key = savedKey(),
        selected = model();
      if (!key) {
        settings(() => start(parent));
        return;
      }
      state.busy = true;
      bar.dataset.phase = 'busy';
      translate.removeAttribute('aria-pressed');
      const controller = new AbortController();
      const cancel = () => controller.abort();
      scope.signal.addEventListener('abort', cancel, { once: true });
      parent?.addEventListener('abort', cancel, { once: true });
      stop.onclick = () => controller.abort();
      stop.hidden = false;
      translate.disabled = true;
      configure.disabled = true;
      status.className = 'status';
      try {
        if (!rows.some((row) => !row.fixedHeading)) throw new Error(name + '中没有找到可翻译的文字。');
        const fetched = await translateRows(
          rows,
          kind,
          key,
          selected,
          controller.signal,
          () => (status.textContent = '翻译中…'),
        );
        if (!target.isConnected || !sameRows(rows, readRows(target, kind)))
          throw new Error('页面内容刚刚更新，请再点一次翻译。');
        state.panel = renderTranslation(target, kind, rows);
        if (kind === 'comment') host.after(state.panel);
        else target.prepend(state.panel);
        state.source = rows;
        display(true);
        bar.dataset.phase = 'success';
        status.textContent = fetched ? '已译 · ' + selected : '已缓存';
      } catch (e) {
        state.panel?.remove();
        state.panel = null;
        copyChinese.hidden = true;
        bar.dataset.phase = controller.signal.aborted ? 'cancelled' : 'error';
        status.className = 'status error';
        status.textContent = e instanceof Error ? e.message : '翻译失败，请重试。';
        translate.textContent = '重试';
      } finally {
        scope.signal.removeEventListener('abort', cancel);
        parent?.removeEventListener('abort', cancel);
        state.busy = false;
        translate.disabled = false;
        configure.disabled = false;
        stop.hidden = true;
        stop.onclick = null;
      }
    }
    translate.addEventListener('click', () => start());
    configure.addEventListener('click', () => settings(null));
    if (kind === 'problem' && !firstOffered && !savedKey()) {
      firstOffered = true;
      settings(() => start());
    }
    return start;
  }
  return {
    mount,
    readingTargets,
    reconcile() {
      for (const [target, dispose] of active)
        if (!target.isConnected || !installed.get(target)?.isConnected) {
          dispose();
          if (target.isConnected) mount(target);
        }
    },
    dispose() {
      active.forEach((stop) => stop());
      document.querySelectorAll('.cfds-comment-launch[' + own + ']').forEach((el) => el.remove());
    },
  };
}
