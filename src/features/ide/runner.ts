import { type extractProblemSamples, compareSampleOutput } from './samples';
import { runCfCustomTest } from '../../platform/codeforces/customTest';
export type Sample = ReturnType<typeof extractProblemSamples>[number];
export type RunState = {
  status: 'idle' | 'running' | 'pass' | 'fail' | 'ce' | 're' | 'tle' | 'done' | 'verify' | 'error';
  output: string;
  stat: string;
  message: string;
};
export async function runSample(
  code: string,
  sample: Sample,
  language: string,
  signal: AbortSignal,
  progress: (msg: string) => void,
): Promise<RunState> {
  const empty = { output: '', stat: '' };
  try {
    const res = await runCfCustomTest(code, sample.input, language, signal, progress);
    signal.throwIfAborted();
    if (!res.ok) return { ...empty, status: res.kind, message: res.message };
    return {
      status: res.status === 'done' ? compareSampleOutput(res.output, sample.expected) : res.status,
      output: res.output,
      stat: res.stat,
      message: '',
    };
  } catch (error) {
    if (signal.aborted) return { ...empty, status: 'idle', message: '已取消。' };
    return { ...empty, status: 'error', message: error instanceof Error ? error.message : '运行失败。' };
  }
}
