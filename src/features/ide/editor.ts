import { shortcut } from './shortcuts';
export function bindEditor(
  codeArea: HTMLTextAreaElement,
  gutter: HTMLElement,
  cursorStatus: HTMLElement,
  scheduleSave: () => void,
  commands: Parameters<typeof shortcut>[1],
) {
  let lastLineCount = 0;
  const syncGutter = () => {
    const count = codeArea.value.split('\n').length;
    if (count !== lastLineCount) {
      lastLineCount = count;
      gutter.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n');
    }
    gutter.scrollTop = codeArea.scrollTop;
  };
  const updateCursor = () => {
    const pos = codeArea.selectionStart || 0;
    const before = codeArea.value.slice(0, pos);
    const lines = before.split('\n');
    cursorStatus.textContent = 'Ln ' + lines.length + ', Col ' + (lines[lines.length - 1].length + 1);
  };
  syncGutter();
  updateCursor();
  codeArea.addEventListener('scroll', () => {
    gutter.scrollTop = codeArea.scrollTop;
  });
  codeArea.addEventListener('input', () => {
    syncGutter();
    updateCursor();
    scheduleSave();
  });
  codeArea.addEventListener('click', updateCursor);
  codeArea.addEventListener('keyup', updateCursor);
  const PAIRS: Record<string, string> = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };
  codeArea.addEventListener('keydown', (e) => {
    if (e.isComposing || shortcut(e, commands)) return;
    const start = codeArea.selectionStart,
      end = codeArea.selectionEnd,
      val = codeArea.value;
    const insertText = (text: string, selStart: number, selEnd = selStart) => {
      codeArea.value = val.slice(0, start) + text + val.slice(end);
      codeArea.selectionStart = selStart;
      codeArea.selectionEnd = selEnd;
      syncGutter();
      updateCursor();
      scheduleSave();
    };
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        const block = val.slice(lineStart, end);
        const dedented = block.replace(/^(?: {1,4}|\t)/gm, '');
        const diff = block.length - dedented.length;
        const firstRemoved = (val.slice(lineStart, start).match(/^(?: {1,4}|\t)/) || [''])[0].length;
        codeArea.value = val.slice(0, lineStart) + dedented + val.slice(end);
        codeArea.selectionStart = Math.max(lineStart, start - firstRemoved);
        codeArea.selectionEnd = Math.max(lineStart, end - diff);
      } else if (start !== end && val.slice(start, end).includes('\n')) {
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        const block = val.slice(lineStart, end);
        const indented = block.replace(/^/gm, '    ');
        const linesAdded = indented.length - block.length;
        codeArea.value = val.slice(0, lineStart) + indented + val.slice(end);
        codeArea.selectionStart = start + 4;
        codeArea.selectionEnd = end + linesAdded;
      } else {
        insertText('    ', start + 4);
        return;
      }
      syncGutter();
      updateCursor();
      scheduleSave();
      return;
    }
    if (e.key === 'Enter' && start === end) {
      e.preventDefault();
      const lineStart = val.lastIndexOf('\n', start - 1) + 1;
      const line = val.slice(lineStart, start);
      const indent = (line.match(/^[ \t]*/) || [''])[0];
      const extra = /[{\(:]\s*$/.test(line) && !/^\s*\/\//.test(line) ? '    ' : '';
      insertText('\n' + indent + extra, start + 1 + indent.length + extra.length);
      return;
    }
    if (PAIRS[e.key] && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const closeChar = PAIRS[e.key];
      if (start !== end) {
        e.preventDefault();
        insertText(e.key + val.slice(start, end) + closeChar, start + 1, end + 1);
        return;
      }
      if ((e.key === '"' || e.key === "'") && val[start] === e.key) {
        e.preventDefault();
        codeArea.selectionStart = codeArea.selectionEnd = start + 1;
        return;
      }
      e.preventDefault();
      insertText(e.key + closeChar, start + 1);
      return;
    }
    if (
      start === end &&
      Object.values(PAIRS).includes(e.key) &&
      val[start] === e.key &&
      !e.ctrlKey &&
      !e.metaKey
    ) {
      e.preventDefault();
      codeArea.selectionStart = codeArea.selectionEnd = start + 1;
      return;
    }
    if (e.key === 'Backspace' && start === end && start > 0 && PAIRS[val[start - 1]] === val[start]) {
      e.preventDefault();
      codeArea.value = val.slice(0, start - 1) + val.slice(start + 1);
      codeArea.selectionStart = codeArea.selectionEnd = start - 1;
      syncGutter();
      updateCursor();
      scheduleSave();
    }
  });
  return { syncGutter, updateCursor };
}
