import { type Transfer } from '../../core/records';
import { Scope } from '../../core/lifecycle';
import { owned, make } from '../../utils/dom';
import { customTestPage } from '../../platform/codeforces/routes';
import { readIdeTransfer, clearIdeTransfer } from './transfer';
import { copyButton } from '../clipboard/index';

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
export function formField(form: HTMLFormElement, name: string) {
  const field = form.elements.namedItem(name);
  return field instanceof HTMLInputElement ||
    field instanceof HTMLTextAreaElement ||
    field instanceof HTMLSelectElement
    ? field
    : null;
}
function setFormSelectValue(select: Field | null, id: string) {
  if (!(select instanceof HTMLSelectElement) || !id) return false;
  const option = [...select.options].find((opt) => !opt.disabled && opt.value === String(id));
  if (!option || select.value === option.value) return !!option;
  select.value = option.value;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
const ideTransferApplied = new WeakSet<HTMLFormElement>();
export function applyIdeCodeToForm(
  form: HTMLFormElement,
  transfer: Transfer,
  names: { codeName: string; inputName?: string },
  onDone: (() => void) | null,
  onPartial: (() => void) | null,
  attachCopy: (el: HTMLButtonElement) => void,
  life: Scope,
) {
  if (!formField(form, names.codeName) || ideTransferApplied.has(form)) return;
  ideTransferApplied.add(form);
  const langSel = formField(form, 'programTypeId');
  const langOk = setFormSelectValue(langSel, transfer.lang);
  const inputField = names.inputName ? formField(form, names.inputName) : null;
  if (inputField && typeof transfer.input === 'string') {
    inputField.value = transfer.input;
    inputField.dispatchEvent(new Event('input', { bubbles: true }));
    inputField.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const sourceField = formField(form, names.codeName);
  const fillSource = () => {
    const sourceField = formField(form, names.codeName);
    if (!sourceField || !sourceField.isConnected) {
      ideTransferApplied.delete(form);
      return;
    }
    if (typeof transfer.code === 'string') {
      sourceField.value = transfer.code;
      sourceField.dispatchEvent(new Event('input', { bubbles: true }));
      sourceField.dispatchEvent(new Event('change', { bubbles: true }));
    }
    clearIdeTransfer(transfer.target, transfer);
    if (langOk) onDone?.();
    else onPartial?.();
  };
  const toggle = form.querySelector<HTMLInputElement>('#toggleEditorCheckbox');
  const toggleLabel = toggle
    ? form.querySelector('label[for="toggleEditorCheckbox"]')?.textContent ||
      toggle.parentElement?.textContent ||
      ''
    : '';
  const hiddenSource = sourceField && sourceField.offsetParent === null;
  if (
    toggle &&
    hiddenSource &&
    !toggle.checked &&
    /switch off|turn off|关闭编辑器|禁用编辑器|выключить/i.test(toggleLabel)
  ) {
    toggle.click();
    const timer = setTimeout(() => {
      if (form.isConnected) fillSource();
    }, 80);
    life.defer(() => clearTimeout(timer));
  } else {
    fillSource();
  }
  if (typeof transfer.code === 'string' && transfer.code) {
    const copyBtn = copyButton('复制代码', () => transfer.code);
    attachCopy?.(copyBtn);
  }
}
export function setupCustomTestPrefill(life: Scope) {
  if (!customTestPage.test(location.pathname)) return;
  const transfer = readIdeTransfer('customtest', null);
  if (!transfer || (transfer.scope && transfer.scope !== location.pathname.match(customTestPage)?.[1]))
    return;
  const hint = owned(make('div', null, 'cfds-submit-hint'));
  const status = make('span', '已填入代码和样例输入');
  status.setAttribute('role', 'status');
  hint.append(status);
  let done = false;
  const tryFill = () => {
    if (done) return;
    const form = [...document.forms].find(
      (item) => new URL(item.action).origin === location.origin && item.elements.namedItem('sourceCode'),
    );
    if (!form) return;
    done = true;
    observer.disconnect();
    clearTimeout(timeout);
    form.before(hint);
    applyIdeCodeToForm(
      form,
      transfer,
      { codeName: 'sourceCode', inputName: 'input' },
      null,
      null,
      (copyBtn) => hint.append(copyBtn),
      life,
    );
  };
  const observer = new MutationObserver(tryFill);
  observer.observe(document.body, { childList: true, subtree: true });
  const timeout = setTimeout(() => observer.disconnect(), 10_000);
  life.defer(() => {
    clearTimeout(timeout);
    observer.disconnect();
    hint.remove();
  });
  tryFill();
}
