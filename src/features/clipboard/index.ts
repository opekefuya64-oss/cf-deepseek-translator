import { own, button, hiddenByStyle } from '../../utils/dom';
import { blockSelector, visualMath, mathScript, mathSource, copySymbol } from '../translation/tokenizer';
export function preformattedText(node: Element) {
  // Codeforces can wrap each sample line in a div, including empty lines.
  if (!node.childElementCount || ![...node.children].every((row) => row.matches('.test-example-line')))
    return (node as HTMLElement).innerText;
  const lines: string[] = [];
  for (const child of node.childNodes) {
    if (child instanceof HTMLElement) lines.push(child.innerText);
    else if (child instanceof Text && child.data.trim()) lines.push(child.data.replace(/\n$/, ''));
  }
  return lines.join('\n');
}

export function clipboardText(target: Element): string {
  const lines: string[] = [];
  let inline = '';
  function flush() {
    const line = inline.replace(/\s+/gu, ' ').trim();
    if (line) lines.push(line);
    inline = '';
  }
  function visit(node: Node) {
    if (node instanceof Text) {
      inline += node.data;
      return;
    }
    if (!(node instanceof Element)) return;
    if (node.matches(mathScript)) {
      if (!node.previousElementSibling?.matches(visualMath)) inline += node.textContent;
      return;
    }
    if (
      node.matches(
        '[hidden],script,style,noscript,template,iframe,button,[role="button"],form,input,select,textarea,.input-output-copier,.source-copier,.MathJax_Preview,.MJX_Assistive_MathML,.translate-problem-statement,.translate-problem-statement-panel',
      )
    )
      return;
    if (hiddenByStyle(node)) return;
    if (node.matches(visualMath)) {
      const math = node.localName === 'math' ? node : node.querySelector('math');
      inline += mathSource(node) || (math ? (copySymbol(math) as Element).outerHTML : node.textContent);
      return;
    }
    if (node.matches('[aria-hidden="true"]') || (node.hasAttribute(own) && node !== target)) return;
    switch (node.localName) {
      case 'br':
        flush();
        return;
      case 'pre':
        flush();
        lines.push(preformattedText(node));
        return;
      case 'img': {
        const img = node as HTMLImageElement;
        const src = img.currentSrc || img.src;
        inline += '〔' + (img.alt || '插图') + (/^https?:\/\//i.test(src) ? ' ' + src : '') + '〕';
        return;
      }
      case 'sub':
      case 'sup':
        inline += node.localName === 'sub' ? '_{' : '^{';
        node.childNodes.forEach(visit);
        inline += '}';
        return;
      case 'tr':
        flush();
        lines.push(Array.from((node as HTMLTableRowElement).cells, clipboardText).join('\t'));
        return;
      case 'ol':
      case 'ul': {
        flush();
        const first = (node as HTMLOListElement).reversed ? node.querySelectorAll(':scope > li').length : 1;
        let ordinal = node.hasAttribute('start') ? (node as HTMLOListElement).start : first;
        for (const item of node.childNodes) {
          if (!(item instanceof HTMLLIElement)) {
            visit(item);
            continue;
          }
          flush();
          if (item.hasAttribute('value')) ordinal = item.value;
          const content = clipboardText(item);
          if (content) lines.push((node.localName === 'ol' ? ordinal + '. ' : '• ') + content);
          ordinal += (node as HTMLOListElement).reversed ? -1 : 1;
        }
        flush();
        return;
      }
    }
    const property = node.matches('.property-title');
    const block = !property && node.matches(blockSelector + ',.cfds-line');
    if (block) flush();
    node.childNodes.forEach(visit);
    if (property) inline += ' ';
    if (block) flush();
  }
  visit(target);
  flush();
  return lines.join('\n');
}

export function copyButton(label: string, getText: () => string) {
  const copy = button(label);
  copy.dataset.copy = label;
  copy.setAttribute('aria-live', 'polite');
  let reset: number | undefined;
  copy.addEventListener('click', async () => {
    clearTimeout(reset);
    delete copy.dataset.copied;
    copy.disabled = true;
    try {
      const text = getText();
      if (text.trim()) {
        if (typeof GM !== 'undefined' && typeof GM.setClipboard === 'function')
          await GM.setClipboard(text, 'text');
        else await navigator.clipboard.writeText(text);
        copy.dataset.copied = '';
        copy.textContent = '已复制';
      } else {
        copy.textContent = '没有可复制的内容';
      }
    } catch {
      copy.textContent = '复制失败，请重试';
    } finally {
      copy.disabled = false;
      reset = setTimeout(() => {
        delete copy.dataset.copied;
        copy.textContent = label;
      }, 2200);
    }
  });
  return copy;
}
