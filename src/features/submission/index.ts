import { storage } from '../../core/storage';
import { Scope } from '../../core/lifecycle';
import { owned, make, button } from '../../utils/dom';
import { submitPage, problemContext } from '../../platform/codeforces/routes';
import { readIdeTransfer } from './transfer';

import { formField, applyIdeCodeToForm } from './forms';
type WritableField = HTMLInputElement | HTMLSelectElement;
export function setupProblemPrefill(life: Scope) {
  const recentKey = 'cfds.recentProblem';
  const current = problemContext(location.pathname);
  if (current) {
    const remember = () => {
      try {
        storage.session.setItem(recentKey, JSON.stringify({ path: current.path, time: Date.now() }));
      } catch {
        /* The submit shortcut carries its own problem context. */
      }
    };
    remember();
    window.addEventListener('pageshow', remember, { signal: life.signal });
    return;
  }
  const scope = location.pathname.match(submitPage)?.[1];
  if (!scope) return;
  const referrer = document.referrer ? new URL(document.referrer) : null;
  const linked = new URLSearchParams(location.hash.slice(1)).get('cfds-problem');
  const direct = problemContext(
    linked || (referrer?.origin === location.origin ? referrer.pathname : null),
  );
  let recent;
  try {
    const item = storage.session.json<{ path: string; time: number }>(recentKey);
    if (item && Date.now() - item.time < 3_600_000) recent = problemContext(item.path);
  } catch {
    /* Ignore storage unavailable or written by an older version. */
  }
  const candidate = direct || recent;
  if (!candidate) return;
  const problem = candidate;
  const fromMainArchive = problem.scope === '/problemset';
  const fromContest = problem.scope === '/contest/' + problem.contest;
  if (
    problem.scope !== scope &&
    !(fromMainArchive && scope === '/contest/' + problem.contest) &&
    !(fromContest && scope === '/problemset')
  )
    return;

  const hint = owned(make('div', null, 'cfds-submit-hint'));
  const status = make('span');
  status.setAttribute('role', 'status');
  const apply = button('填入 ' + problem.code);
  hint.append(status, apply);
  const automatic = !!direct;
  let override = false,
    changing = false,
    cancelled = false;
  let watchedForm: HTMLFormElement, timeout: number, retry: number;
  const observer = new MutationObserver(check);
  function writable(field: Element | null): field is WritableField {
    return (
      !!field?.matches?.(
        'select,input:not([type]),input[type="text"],input[type="search"],input[type="number"]',
      ) && !(field instanceof HTMLInputElement && field.readOnly)
    );
  }
  function selectedValue(field: WritableField, candidates: string[]) {
    if (field.disabled) return null;
    if (!(field instanceof HTMLSelectElement)) return candidates[0];
    const options = [...field.options].filter((option) => !option.matches(':disabled'));
    for (const value of candidates) {
      const exact = options.find((option) => option.value.toUpperCase() === value.toUpperCase());
      if (exact) return exact.value;
    }
    if (
      candidates.includes('main') &&
      options.some(
        (option) => option.value === '' && /^(Main|主站题库|主站|Основные)$/i.test(option.text.trim()),
      )
    )
      return '';
    return null;
  }
  function show(message: string, action: boolean) {
    if (status.textContent !== message) status.textContent = message;
    apply.hidden = !action;
    if (!hint.isConnected) watchedForm.before(hint);
  }
  function check() {
    if (changing || cancelled) return;
    const form = [...document.forms].find((item) => {
      if (
        item.method !== 'post' ||
        !(
          item.elements.namedItem('submittedProblemCode') ||
          item.elements.namedItem('submittedProblemIndex')
        )
      )
        return false;
      try {
        const action = new URL(item.action);
        return action.origin === location.origin && action.pathname.match(submitPage)?.[1] === scope;
      } catch {
        return false;
      }
    });
    if (!form) return;
    watchedForm = form;
    const code = formField(form, 'submittedProblemCode');
    const index = formField(form, 'submittedProblemIndex');
    const field = writable(code) ? code : index;
    if (!writable(field)) return;
    const contest = formField(form, 'contestId');
    const list = formField(form, 'problemsetName') || formField(form, 'submittedProblemsetName');
    const listName = problem.scope.match(/^\/problemsets\/([\w-]+)$/)?.[1];
    const plan: [WritableField, string[]][] = [];
    if (writable(list)) plan.push([list, listName ? [listName] : ['main', 'problemset', 'codeforces']]);
    if (writable(contest)) plan.push([contest, [problem.contest]]);
    else if (
      /^[1-9]\d*$/.test(contest?.value || '') &&
      contest?.value !== problem.contest &&
      field === index
    )
      return;
    const scopedIndex = scope !== '/problemset' || writable(contest) || contest?.value === problem.contest;
    const values = scopedIndex && field === index ? [problem.index, problem.code] : [problem.code];
    if (scopedIndex && field === code && field.tagName === 'SELECT') values.push(problem.index);
    plan.push([field, values]);

    if (!automatic && !override) {
      show('上次打开的题目', true);
      return;
    }
    // Existing selections can come from a failed submit, browser restore, or the user.
    if (
      !override &&
      plan.some(
        ([input, values]) =>
          !/^(?:|-1|0)$/.test(input.value.trim()) &&
          !(input instanceof HTMLSelectElement && input.selectedOptions[0]?.disabled) &&
          !values.some((value) => value.toUpperCase() === input.value.trim().toUpperCase()),
      )
    ) {
      show('当前已有其他题目', true);
      return;
    }
    for (const [input, values] of plan) {
      const value = selectedValue(input, values);
      if (value === null) return;
      if (input.value === value) continue;
      changing = true;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      changing = false;
      // Choosing the contest or collection can replace the next dropdown.
      if (input !== field) {
        clearTimeout(retry);
        retry = setTimeout(check, 0);
        return;
      }
    }
    if (field.value && field.isConnected) {
      const transfer = readIdeTransfer('submit', problem.path);
      if (transfer && formField(form, 'source')) {
        applyIdeCodeToForm(
          form,
          transfer,
          { codeName: 'source' },
          () => {
            show('已填入 ' + problem.code + '（含语言和代码）', false);
          },
          () => {
            show('已填入 ' + problem.code + '（代码已就绪）', false);
          },
          (copyBtn) => {
            if (!hint.contains(copyBtn)) hint.append(copyBtn);
          },
          life,
        );
      } else {
        show('已选择 ' + problem.code, false);
      }
    }
  }
  apply.addEventListener('click', () => {
    override = true;
    start();
  });
  document.addEventListener(
    'input',
    (event) => {
      if (
        event.isTrusted &&
        (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) &&
        event.target.form === watchedForm &&
        /^(submittedProblemCode|submittedProblemIndex|contestId|problemsetName|submittedProblemsetName)$/.test(
          event.target.name,
        )
      ) {
        cancelled = true;
        observer.disconnect();
        clearTimeout(timeout);
        hint.remove();
      }
    },
    { signal: life.signal },
  );
  function start() {
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'readonly', 'value'],
    });
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      observer.disconnect();
      if (watchedForm?.isConnected && !hint.isConnected)
        show('请在提交表单确认题号 ' + problem.code, false);
    }, 10_000);
    check();
  }
  life.defer(() => {
    cancelled = true;
    clearTimeout(timeout);
    clearTimeout(retry);
    observer.disconnect();
    hint.remove();
  });
  start();
}
