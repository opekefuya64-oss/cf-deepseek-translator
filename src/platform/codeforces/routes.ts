import { make } from '../../utils/dom';
export const submitPage =
  /^(\/(?:group\/[\w-]+\/)?(?:contest|gym)\/\d+|\/problemset|\/problemsets\/[\w-]+)\/submit\/?$/;
export const customTestPage =
  /^(\/(?:group\/[\w-]+\/)?(?:contest|gym)\/\d+|\/problemset|\/problemsets\/[\w-]+)\/customtest\/?$/;

export function problemContext(path: unknown) {
  if (typeof path !== 'string') return null;
  const archive = path.match(/^(\/problemset|\/problemsets\/[\w-]+)\/problem\/(\d+)\/([a-z0-9]+)\/?$/i);
  const scoped = path.match(/^(\/(?:group\/[\w-]+\/)?(?:contest|gym)\/(\d+))\/problem\/([a-z0-9]+)\/?$/i);
  const match = archive || scoped;
  if (!match) return null;
  const [, scope, contest, rawIndex] = match;
  const index = rawIndex.toUpperCase();
  return { path, scope, contest, index, code: contest + index, archive: !!archive };
}

export type Problem = NonNullable<ReturnType<typeof problemContext>>;
export function submitUrl(problem: Problem, origin = location.origin) {
  const url = new URL(problem.scope + '/submit', origin);
  if (problem.archive) {
    url.searchParams.set('contestId', problem.contest);
    url.searchParams.set('problemIndex', problem.index);
  } else {
    url.searchParams.set('submittedProblemIndex', problem.index);
  }
  url.hash = new URLSearchParams({ 'cfds-problem': problem.path }).toString();
  return url.href;
}
export function submitProblemLink(problem: Problem) {
  const link = make('a', '提交', 'submit-link');
  link.href = submitUrl(problem);
  return link;
}
