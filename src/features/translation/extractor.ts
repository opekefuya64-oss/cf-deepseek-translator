import { own, hiddenByStyle } from '../../utils/dom';
import { chineseHeadings } from '../localization/labels';
import { type ReadingKind, type Row } from './types';
import { blockSelector, skipSelector, visualMath, tokens, extract } from './tokenizer';
export function readingRoots(target: Element, kind: ReadingKind): Element[] {
  if (kind === 'problem') return [target];
  if (kind === 'comment') return [target.querySelector('.ttypography') || target];
  const title = target.querySelector(':scope > .title') || target.querySelector('.title');
  const body = target.querySelector(':scope > .content') || target.querySelector('.content, .ttypography');
  // On the feed the link to the full entry is a sibling of the article's typography block.
  const sections =
    body && !body.matches('.ttypography')
      ? [...body.querySelectorAll('.ttypography')].filter(
          (el) => !el.parentElement?.closest('.ttypography'),
        )
      : [];
  return [title, ...(sections.length ? sections : [body])].filter((e): e is Element => !!e);
}
export function readRows(target: Element, kind: ReadingKind) {
  const rows: Row[] = [];
  function walk(el: Element) {
    if (el.matches(skipSelector) || hiddenByStyle(el)) return;
    if (kind === 'problem' && el.matches('.header')) {
      const title = el.querySelector('.title');
      if (title) walk(title);
      return;
    }
    let run: ChildNode[] = [];
    function flush() {
      if (!run.length) return;
      const { text, symbols } = extract(run);
      if (text && /\p{L}/u.test(text.replace(tokens, ''))) {
        rows.push({
          text,
          symbols,
          parts: [],
          first: run[0],
          after: run[run.length - 1],
          fixedHeading: el.matches('.section-title') && chineseHeadings.has(text),
        });
      }
      run = [];
    }
    for (const child of el.childNodes) {
      if (child instanceof Element && child.hasAttribute(own)) continue;
      if (child instanceof Element && child.matches(blockSelector + ',pre') && !child.matches(visualMath)) {
        flush();
        if (!child.matches(skipSelector)) walk(child);
      } else run.push(child);
    }
    flush();
  }
  readingRoots(target, kind).forEach(walk);
  return rows;
}

export function sameRows(rows: Row[], previous: Row[]) {
  return (
    rows.length === previous.length &&
    rows.every((row, i) => {
      const other = previous[i];
      return (
        row.first === other.first &&
        row.after === other.after &&
        row.text === other.text &&
        row.symbols.length === other.symbols.length &&
        row.symbols.every((symbol, j) => symbol.hint === other.symbols[j].hint)
      );
    })
  );
}
