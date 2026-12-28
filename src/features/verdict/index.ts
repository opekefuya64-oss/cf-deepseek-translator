import type { PendingVerdict } from '../../core/records';
import { storage } from '../../core/storage';
import { Scope } from '../../core/lifecycle';

import { submitPage, problemContext } from '../../platform/codeforces/routes';

import { formField } from '../submission/forms';
import { savedSounds, unlockSound, playResultSound } from './audio';
import { finalVerdict } from '../../platform/codeforces/verdict';
import { bundledSounds } from './bundled';
export function watchVerdicts(life: Scope) {
  const storageKey = 'cfds.pendingVerdict.v1';
  const lastPlayedKey = 'cfds.lastVerdictSound';
  const resultPage = /\/(?:my|status)(?:\/|$)|^\/submissions\//;
  const verdictSelector = '.submissionVerdictWrapper,[submissionverdict],[data-verdict]';
  let playingId: string | undefined;
  const handleOf = (link?: HTMLAnchorElement | null) =>
    link?.pathname.match(/^\/profile\/([^/]+)\/?$/i)?.[1].toLowerCase();
  const currentHandle = () =>
    document.querySelector<HTMLMetaElement>('meta[name="handle"]')?.content?.trim().toLowerCase() ||
    handleOf(document.querySelector<HTMLAnchorElement>('#header .lang-chooser a[href*="/profile/"]'));
  const pending = () => {
    try {
      const item = storage.session.json<PendingVerdict>(storageKey);
      return item &&
        typeof item.scope === 'string' &&
        typeof item.handle === 'string' &&
        Number.isFinite(item.time) &&
        Date.now() - item.time < (item.id ? 86_400_000 : 180_000)
        ? item
        : null;
    } catch {
      return null;
    }
  };
  function rowTimeMatches(row: HTMLTableRowElement, requested: number) {
    const timeCell = row.cells[1];
    const stamp = timeCell?.querySelector('.format-time,time');
    const offset = document.querySelector<HTMLMetaElement>('meta[name="utc_offset"]')?.content || '+03:00';
    const values = [
      stamp?.getAttribute('datetime'),
      stamp?.getAttribute('title'),
      stamp?.textContent || timeCell?.textContent,
    ];
    let readable = false;
    for (const value of values) {
      if (!value) continue;
      const text = value.trim().replace(/^(\d{2})\.(\d{2})\.(\d{4})/, '$2/$1/$3');
      const earliest = /:\d{2}:\d{2}/.test(text)
        ? requested - 3000
        : Math.floor((requested - 3000) / 60000) * 60000;
      for (const date of [Date.parse(text), Date.parse(text + ' ' + offset)]) {
        if (Number.isFinite(date)) readable = true;
        if (date >= earliest && date <= requested + 180_000) return true;
      }
    }
    return readable ? false : null;
  }
  function check() {
    if (!resultPage.test(location.pathname)) return;
    const item = pending();
    if (!item || (currentHandle() && currentHandle() !== item.handle)) return;
    if (item.scope !== '/problemset' && !location.pathname.startsWith(item.scope + '/')) return;
    // During some contests the time column shows elapsed time instead of a date.
    // Only use that row on the immediate redirect from our own submission form.
    const from = document.referrer ? new URL(document.referrer) : null;
    const freshRedirect =
      /\/my\/?$/.test(location.pathname) &&
      Date.now() - item.time < 30_000 &&
      from?.origin === location.origin &&
      from.pathname === item.from &&
      ((performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)?.redirectCount ?? 0) >
        0;
    const rows = [...document.querySelectorAll<HTMLTableRowElement>('tr[data-submission-id]')].filter(
      (candidate) => {
        const id = candidate.dataset.submissionId;
        if (!id || !/^\d+$/.test(id)) return false;
        if (item.id) return id === item.id;
        const authors =
          candidate.cells[2]?.querySelectorAll<HTMLAnchorElement>('a[href*="/profile/"]') || [];
        const problem = candidate.querySelector('td[data-problemid],.problem-cell') || candidate.cells[3];
        const context = problemContext(
          problem?.querySelector<HTMLAnchorElement>('a[href*="/problem/"]')?.pathname,
        );
        const index =
          context?.index || problem?.textContent.trim().match(/^([a-z]\w*)(?=\s|[-–.]|$)/i)?.[1];
        if (
          ![...authors].some((author) => handleOf(author) === item.handle) ||
          Number(id) <= item.previous ||
          (item.contest && context && context.contest !== item.contest) ||
          (item.index && index?.toUpperCase() !== item.index.toUpperCase())
        )
          return false;
        return rowTimeMatches(candidate, item.time) ?? freshRedirect;
      },
    );
    const row = rows.reduce<HTMLTableRowElement | null>(
      (latest, candidate) =>
        !latest || Number(candidate.dataset.submissionId) > Number(latest.dataset.submissionId)
          ? candidate
          : latest,
      null,
    );
    if (!row) return;
    if (!item.id) {
      item.id = row.dataset.submissionId;
      storage.session.setItem(storageKey, JSON.stringify(item));
    }
    if (playingId === item.id) return;
    const node = row.querySelector<HTMLElement>(verdictSelector);
    const cell =
      row.querySelector<HTMLElement>('td.status-verdict-cell,.verdict-cell') || node?.closest('td') || node;
    const result = cell && finalVerdict(cell);
    if (!result || !cell || !item.id) return;
    const sounds = savedSounds();
    if (sounds.enabled === false || !sounds[result]) {
      storage.session.removeItem(storageKey);
      stopObserving();
      return;
    }
    playingId = item.id;
    playResultSound(cell, sounds[result], bundledSounds[result], () => {
      storage.session.setItem(lastPlayedKey, item.id!);
      if (pending()?.id === item.id) {
        storage.session.removeItem(storageKey);
        stopObserving();
      }
    });
  }
  function trackSubmission(event: Event & { submitter?: HTMLElement | null }) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if ((event.submitter?.getAttribute('formmethod') || form.method).toLowerCase() !== 'post') return;
    const action = new URL(event.submitter?.getAttribute('formaction') || form.action, location.href);
    const scope = action.pathname.match(submitPage)?.[1],
      handle = currentHandle();
    const sounds = savedSounds();
    if (
      action.origin !== location.origin ||
      !scope ||
      !handle ||
      sounds.enabled === false ||
      !(sounds.ac || sounds.other)
    )
      return;
    const knownIds = [storage.session.getItem(lastPlayedKey), pending()?.id];
    document
      .querySelectorAll<HTMLTableRowElement>('tr[data-submission-id]')
      .forEach((row) => knownIds.push(row.dataset.submissionId));
    const previous = Math.max(0, ...knownIds.map((id) => Number(id) || 0));
    const bareIndex = formField(form, 'submittedProblemIndex')?.value?.trim();
    const code = formField(form, 'submittedProblemCode')?.value?.trim() || bareIndex;
    const combined = scope === '/problemset' ? code?.match(/^(\d+)([a-z][a-z0-9]*)$/i) : null;
    const contest = combined?.[1],
      index = combined?.[2] || bareIndex;
    storage.session.setItem(
      storageKey,
      JSON.stringify({
        scope,
        handle,
        previous,
        contest,
        index,
        from: location.pathname,
        time: Date.now(),
      }),
    );
    unlockSound().catch(() => {});
  }
  document.addEventListener('submit', trackSubmission, { capture: true, signal: life.signal });
  // Native form.submit() skips the submit event but still constructs the form data.
  document.addEventListener('formdata', trackSubmission, { capture: true, signal: life.signal });
  const waiting = pending();
  if (!resultPage.test(location.pathname) || !waiting) return;
  const observer = new MutationObserver(() => {
    if (pending()) check();
    else stopObserving();
  });
  life.observe(observer, document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      'submissionverdict',
      'data-verdict',
      'data-submission-id',
      'class',
      'hidden',
      'style',
      'aria-hidden',
    ],
  });
  function expire() {
    const value = pending();
    if (!value) {
      observer.disconnect();
      return;
    }
    // Once a submission ID is known, the original 3 min window becomes 24 hours.
    const delay = value.time + (value.id ? 86_400_000 : 180_000) - Date.now();
    timer = setTimeout(expire, Math.max(1, Math.min(delay, 86_400_000)));
  }
  let timer: number;
  function stopObserving() {
    clearTimeout(timer);
    observer.disconnect();
  }
  life.defer(() => clearTimeout(timer));
  check();
  expire();
}
