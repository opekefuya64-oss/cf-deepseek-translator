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
    el.setAttribute('aria-disabled', 'true');
    el.tabIndex = -1;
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
    // A rejected anonymous lookup says nothing about the actual problem page.
    const group = make('span', null, 'luogu-fallback');
    const link = make('a', '洛谷', 'luogu-link');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = '直接打开洛谷 ' + pid + '（收录和译文状态未知）';
    link.setAttribute('aria-label', link.title);
    const retry = button('重试', 'luogu-btn recheck');
    retry.title = message + '，点击重新检测 ' + pid;
    retry.setAttribute('aria-label', retry.title);
    retry.addEventListener('click', () => check(true));
    group.append(link, retry);
    return group;
  };
  let current: HTMLElement = makeChecking();
  function replace(next: HTMLElement) {
    const refocus = current.matches(':focus-within');
    current.replaceWith(next);
    current = next;
    if (refocus) (next.querySelector('button') || next).focus();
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
