import { pause } from '../../core/lifecycle';
import { isCfChallenge } from './language';
export type RunResult =
  | { ok: false; kind: 'verify' | 'error'; message: string }
  | { ok: true; status: 'ce' | 'done' | 'tle' | 're'; output: string; stat: string };
interface Reply {
  comment?: string;
  compilationError?: string;
  error?: string;
  customTestSubmitId?: number | string;
  output?: string;
  stat?: string;
}
function readPageCsrf() {
  return (
    document.querySelector('.csrf-token')?.getAttribute('data-csrf') ||
    document.querySelector('meta[name="X-Csrf-Token"]')?.getAttribute('content') ||
    document.querySelector<HTMLInputElement>('input[name="csrf_token"]')?.value ||
    ''
  );
}
export async function runCfCustomTest(
  code: string,
  input: string,
  langId: string,
  signal: AbortSignal,
  onProgress?: (message: string) => void,
): Promise<RunResult> {
  const csrf = readPageCsrf();
  if (!csrf) {
    return { ok: false, kind: 'verify', message: '未检测到登录状态或令牌，请先登录 Codeforces 后再运行。' };
  }
  const endpoint = new URL('/data/customtest', location.origin).href;
  const postForm = async (params: Record<string, string>) => {
    const body = new URLSearchParams(params);
    const res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: body.toString(),
      signal,
    });
    const text = await res.text();
    if (isCfChallenge(res, text)) return { challenged: true };
    let json: Reply | null = null;
    try {
      json = JSON.parse(text);
    } catch {}
    if (!json) return { challenged: res.status >= 400 || /<!doctype|<html/i.test(text), badText: text };
    return { ok: res.ok, json };
  };
  const submitRes = await postForm({
    action: 'submitSourceCode',
    csrf_token: csrf,
    input,
    programTypeId: langId,
    sourceCode: code,
  });
  if (submitRes.challenged) {
    return { ok: false, kind: 'verify', message: '未验证或会话受限，请先完成验证后再运行或提交。' };
  }
  const submitData = submitRes.json;
  if (!submitData) {
    return { ok: false, kind: 'error', message: 'Custom Invocation 返回格式异常，请打开原页面查看。' };
  }
  const errText = submitData.error || submitData.comment || '';
  if (submitData.compilationError) {
    return { ok: true, status: 'ce', output: String(submitData.compilationError), stat: '编译错误' };
  }
  if (errText && !submitData.customTestSubmitId) {
    if (/login|log in|enter|csrf|captcha|turnstile|verify|human/i.test(errText)) {
      return { ok: false, kind: 'verify', message: '未验证或登录失效，请先完成验证后再运行或提交。' };
    }
    return { ok: false, kind: 'error', message: errText };
  }
  const submitId = submitData.customTestSubmitId;
  if (!submitId) {
    return {
      ok: false,
      kind: 'verify',
      message: '未验证或请求未受理，请打开 Custom Invocation 检查后重试。',
    };
  }
  const deadline = Date.now() + 45_000;
  let poll = 0;
  while (Date.now() < deadline) {
    poll++;
    onProgress?.('等待评测 ' + poll + '…');
    await pause(poll === 1 ? 450 : 700, signal);
    const verdictRes = await postForm({
      action: 'getVerdict',
      customTestSubmitId: String(submitId),
      csrf_token: csrf,
    });
    if (verdictRes.challenged) {
      return { ok: false, kind: 'verify', message: '未验证或会话受限，请先完成验证后再运行或提交。' };
    }
    const data = verdictRes.json;
    if (!data) continue;
    if (data.compilationError) {
      return { ok: true, status: 'ce', output: String(data.compilationError), stat: '编译错误' };
    }
    if (
      Object.prototype.hasOwnProperty.call(data, 'output') &&
      data.output !== null &&
      data.output !== undefined
    ) {
      const out = String(data.output);
      const stat = String(data.stat || '');
      const low = (out + ' ' + stat).toLowerCase();
      let status: 'done' | 'ce' | 'tle' | 're' = 'done';
      if (/can't compile|compilation error/.test(low)) status = 'ce';
      else if (/time limit exceeded/.test(low)) status = 'tle';
      else if (/runtime error|memory limit exceeded|idleness limit exceeded/.test(low)) status = 're';
      return { ok: true, status, output: out, stat };
    }
    if (data.error && /login|csrf|verify|captcha|turnstile/i.test(data.error)) {
      return { ok: false, kind: 'verify', message: '未验证或登录失效，请先完成验证后再运行或提交。' };
    }
  }
  return { ok: false, kind: 'error', message: '运行超时，请打开 Custom Invocation 查看队列状态。' };
}
