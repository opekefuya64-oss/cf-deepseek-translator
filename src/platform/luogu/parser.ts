import { type LuoguStatus } from '../../core/records';
import { type Problem } from '../codeforces/routes';
export function luoguProblemId(problem: Problem | null) {
  if (!problem) return null;
  if (problem.scope === '/problemset' || problem.scope === '/contest/' + problem.contest) {
    return 'CF' + problem.code;
  }
  return null;
}
export function luoguProblemUrl(pid: string) {
  return 'https://www.luogu.com.cn/problem/' + encodeURIComponent(pid);
}
type Article = Record<string, string | undefined>;
interface Payload {
  status?: number;
  template?: string;
  data?: { problem?: { pid?: string; contenu?: Article }; translations?: Record<string, Article> };
}
function hasLuoguText(block?: Article) {
  if (!block || typeof block !== 'object') return false;
  return ['description', 'background', 'formatI', 'formatO', 'hint'].some(
    (key) => typeof block[key] === 'string' && block[key].trim(),
  );
}
export function parseLuoguPayload(pid: string, payload: Payload): LuoguStatus {
  if (!payload || typeof payload !== 'object') throw new Error('洛谷返回了无法识别的响应');
  if (payload.status === 404) return { exists: false, hasZh: false };
  if (payload.template === 'error') throw new Error('洛谷未返回题目信息');
  const problem = payload.data?.problem;
  if (
    payload.status !== 200 ||
    !problem ||
    typeof problem.pid !== 'string' ||
    problem.pid.toUpperCase() !== pid.toUpperCase()
  ) {
    throw new Error('洛谷返回了无法识别的响应');
  }
  const zh = payload.data?.translations?.['zh-CN'];
  const contenu = problem.contenu;
  const hasZh = hasLuoguText(zh) || (/^zh/i.test(contenu?.locale || '') && hasLuoguText(contenu));
  return { exists: true, hasZh };
}
