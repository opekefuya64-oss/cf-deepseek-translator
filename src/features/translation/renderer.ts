import { owned, make, hiddenByStyle } from '../../utils/dom';
import { type ReadingKind, type Row } from './types';
import {
  blockSelector,
  skipContent,
  visualMath,
  mathScript,
  tokens,
  simpleTags,
  mathSymbol,
  illustration,
} from './tokenizer';
import { readingRoots } from './extractor';
import { preformattedText, copyButton } from '../clipboard/index';
export function translationBlock(tag = 'span') {
  const block = owned(make(tag, null, 'cfds-line'));
  block.lang = 'zh-CN';
  return block;
}
export function renderRow(row: Row) {
  const content = document.createDocumentFragment();
  const text = row.parts.join(' ');
  let offset = 0;
  for (const m of text.matchAll(tokens)) {
    content.append(text.slice(offset, m.index), row.symbols[Number(m[1]) - 1]?.build() || m[0]);
    offset = m.index + m[0].length;
  }
  content.append(text.slice(offset));
  return content;
}

export function renderTranslation(target: Element, kind: ReadingKind, rows: Row[]) {
  const panel = translationBlock('section');
  panel.classList.add('cfds-full');
  panel.setAttribute('aria-label', '全文中文');
  const translations = new Map(rows.filter((row) => !row.fixedHeading).map((row) => [row.first, row]));
  // Rebuild the reading content with passive tags so site IDs, handlers, and widgets stay in the original.
  function copy(node: Node): Node | null {
    if (node instanceof Text) return document.createTextNode(node.data);
    if (!(node instanceof Element)) return null;
    if (node.matches(visualMath)) return mathSymbol(node).build();
    if (node.matches(mathScript)) {
      return node.previousElementSibling?.matches(visualMath) ? null : make('code', node.textContent);
    }
    if (node.matches(skipContent + ',script') || hiddenByStyle(node)) return null;
    if (node.matches('img,svg')) return illustration(node);
    if (node.localName === 'pre') return make('pre', preformattedText(node));
    const tag = node.localName;
    const allowed = node.matches(blockSelector + ',br,hr,a,kbd,samp') || simpleTags.has(tag);
    const out = allowed ? make(tag) : document.createDocumentFragment();
    if (out instanceof HTMLElement) {
      if (node.matches('.title,.section-title')) out.classList.add('cfds-heading');
      if (node.matches('.header .title,.topic > .title')) out.classList.add('cfds-main-title');
      if (node.matches('.property-title')) out.classList.add('property-title');
      for (const attr of ['start', 'reversed', 'type', 'value', 'rowspan', 'colspan']) {
        if (node.hasAttribute(attr)) out.setAttribute(attr, node.getAttribute(attr)!);
      }
      if (
        node instanceof HTMLAnchorElement &&
        out instanceof HTMLAnchorElement &&
        /^https?:\/\//i.test(node.href)
      )
        out.href = node.href;
    }
    for (let child: ChildNode | null = node.firstChild; child;) {
      const row: Row | undefined = translations.get(child);
      const part = row ? renderRow(row) : copy(child);
      if (part) out.append(part);
      child = (row ? row.after : child).nextSibling;
    }
    if (kind === 'problem' && node.matches('.sample-test .input,.sample-test .output')) {
      const sample = out.querySelector('pre');
      const heading = out.querySelector(':scope > .cfds-heading');
      if (sample && heading) {
        heading.classList.add('cfds-sample-heading');
        const copySample = copyButton('复制', () => preformattedText(sample));
        copySample.className = 'cfds-sample-copy';
        copySample.setAttribute(
          'aria-label',
          node.classList.contains('input') ? '复制样例输入' : '复制样例输出',
        );
        heading.append(copySample);
      }
    }
    return out;
  }
  for (const root of readingRoots(target, kind)) {
    const content = copy(root);
    if (content) panel.append(content);
  }
  return panel;
}
