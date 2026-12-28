import { type LuoguStatus } from '../../core/records';
import { luoguProblemUrl, parseLuoguPayload } from './parser';
const luoguPending = new Map<string, Promise<LuoguStatus>>();
export function fetchLuoguStatus(pid: string) {
  if (luoguPending.has(pid)) return luoguPending.get(pid)!;
  const request = new Promise<LuoguStatus>((resolve, reject) => {
    try {
      GM_xmlhttpRequest({
        method: 'GET',
        url: luoguProblemUrl(pid),
        anonymous: true,
        redirect: 'follow',
        timeout: 10000,
        headers: { 'x-lentille-request': 'content-only', Accept: 'application/json' },
        onerror: () => reject(new Error('连接洛谷失败，请检查网络或访问权限')),
        ontimeout: () => reject(new Error('检测洛谷超时')),
        onabort: () => reject(new Error('检测洛谷已取消')),
        onload: (response) => {
          if (response.status === 404) {
            resolve({ exists: false, hasZh: false });
            return;
          }
          if ([403, 418, 429].includes(response.status)) {
            reject(new Error('洛谷限制匿名查询（HTTP ' + response.status + '）'));
            return;
          }
          if (response.status !== 200) {
            reject(new Error('洛谷检测失败（HTTP ' + response.status + '）'));
            return;
          }
          try {
            resolve(parseLuoguPayload(pid, JSON.parse(response.responseText)));
          } catch (error) {
            reject(error instanceof SyntaxError ? new Error('洛谷返回了非 JSON 响应') : error);
          }
        },
      });
    } catch {
      reject(new Error('请求未发出，请检查篡改猴对 www.luogu.com.cn 的访问权限'));
    }
  }).finally(() => {
    luoguPending.delete(pid);
  });
  luoguPending.set(pid, request);
  return request;
}
