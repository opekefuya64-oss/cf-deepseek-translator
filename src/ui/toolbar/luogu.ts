import { make, button } from '../../utils/dom';
import { type Problem } from '../../platform/codeforces/routes';
import { luoguProblemId, luoguProblemUrl } from '../../platform/luogu/parser';
import { getLuoguCached, putLuoguCache } from '../../platform/luogu/cache';
import { fetchLuoguStatus } from '../../platform/luogu/api';
export function luoguProblemControl(problem: Problem) {
  const id = luoguProblemId(problem);
  if (!id) return null;
  const pid = id;
  const url = luoguProblemUrl(pid);
  const makeChecking = () => {
    const el = button('洛谷…', 'luogu-btn');
    el.disabled = true;
    el.title = '正在检查洛谷是否收录 ' + pid;
    return el;
  };
  const makeFound = (hasZh: boolean) => {
    const el = make(
      'a',
      hasZh ? '洛谷 · 有译文' : '洛谷 · 无译文',
      hasZh ? 'luogu-link has-zh' : 'luogu-link',
    );
    el.href = url;
    el.target = '_blank';
    el.rel = 'noopener noreferrer';
    const detail = hasZh ? '含中文题面' : '暂无中文题面';
    el.title = '洛谷已收录 ' + pid + '（' + detail + '），点击在新标签页打开';
    el.setAttribute('aria-label', '打开洛谷 ' + pid + '（' + detail + '）');
    return el;
  };
  const makeMissing = () => {
    const el = button('洛谷无此题', 'luogu-btn missing');
    el.title = '洛谷暂未收录 ' + pid + '（点击重新检测）';
    el.setAttribute('aria-label', '洛谷暂未收录 ' + pid + '，点击重新检测');
    el.addEventListener('click', () => check(true));
    return el;
  };
  const makeFailed = (message: string) => {
    const el = button('洛谷失败', 'luogu-btn retry');
    el.title = (message || '检测失败') + '（点击重试，目标：' + url + '）';
    el.setAttribute('aria-label', '洛谷检测失败，点击重试');
    el.addEventListener('click', () => check(true));
    return el;
  };
  let current: HTMLElement = makeChecking();
  function replace(next: HTMLElement) {
    const refocus =
      current.matches(':focus-visible') ||
      current === (current.getRootNode() as Document | ShadowRoot).activeElement;
    current.replaceWith(next);
    current = next;
    if (refocus) current.focus();
  }
  async function check(force = false) {
    if (!force) {
      const cached = getLuoguCached(pid);
      if (cached) {
        replace(cached.exists ? makeFound(cached.hasZh) : makeMissing());
        return;
      }
    }
    if (force) replace(makeChecking());
    try {
      const result = await fetchLuoguStatus(pid);
      putLuoguCache(pid, result);
      if (current.isConnected) replace(result.exists ? makeFound(result.hasZh) : makeMissing());
    } catch (error) {
      if (current.isConnected) replace(makeFailed(error instanceof Error ? error.message : '检测失败'));
    }
  }
  queueMicrotask(() => {
    if (current.isConnected) check(false);
  });
  return current;
}
