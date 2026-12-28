import { own, make, hiddenByStyle } from '../../utils/dom';
import { type SymbolRef } from './types';

export const blockSelector =
  'div,p,li,ul,ol,section,article,table,thead,tbody,tfoot,tr,td,th,caption,blockquote,h1,h2,h3,h4,h5,h6,dl,dt,dd,center,figure,figcaption';
export const skipContent =
  '[hidden],[aria-hidden="true"],[' +
  own +
  '],button,[role="button"],input,textarea,select,form,[contenteditable]:not([contenteditable="false"]),iframe,template,style,noscript,object,embed,video,audio,canvas,.source-copier,.ace_editor,.CodeMirror,.monaco-editor,.collapsible-topic-options,.input-output-copier,.MathJax_Preview,.MJX_Assistive_MathML,.translate-problem-statement,.translate-problem-statement-panel';
export const skipSelector = skipContent + ',pre,.prettyprint,.sample-test,.sample-tests';
export const visualMath =
  '.MathJax,.MathJax_Display,.MathJax_CHTML,.MathJax_SVG,.MathJax_SVG_Display,mjx-container,.katex,.katex-display,math';
export const mathScript = 'script[type^="math/tex"]';
export function mathSource(node: Element) {
  const next = node.nextElementSibling;
  return (
    (next?.matches(mathScript) && next.textContent) ||
    node.querySelector('annotation[encoding="application/x-tex"]')?.textContent ||
    node.getAttribute('alttext') ||
    node.querySelector('math[alttext]')?.getAttribute('alttext') ||
    node.getAttribute('aria-label')
  );
}
const tex = /\$\$\$[\s\S]*?\$\$\$|\$\$[\s\S]*?\$\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/g;
export const tokens = /⟦(\d+)⟧/g;
// Only recreate known, passive presentation elements. Model output is always a text node.
const mathTags = new Set(
  'math semantics mrow mi mn mo mtext mspace ms mfrac msqrt mroot msub msup msubsup munder mover munderover mmultiscripts mprescripts none mtable mtr mtd mstyle mfenced menclose mpadded mphantom maction maligngroup malignmark'.split(
    ' ',
  ),
);
export const simpleTags = new Set('span sup sub i em b strong var code tt'.split(' '));
export function copySymbol(node: Node): Element | DocumentFragment | Text {
  if (node instanceof Text) return document.createTextNode(node.data);
  if (!(node instanceof Element)) return document.createDocumentFragment();
  const tag = node.localName;
  if (!tag || /^(annotation|annotation-xml|script|style)$/.test(tag))
    return document.createDocumentFragment();
  const math = mathTags.has(tag);
  const out = math
    ? document.createElementNS('http://www.w3.org/1998/Math/MathML', tag)
    : simpleTags.has(tag)
      ? make(tag)
      : document.createDocumentFragment();
  if (out instanceof Element && math)
    for (const attr of [
      'mathvariant',
      'display',
      'stretchy',
      'fence',
      'separator',
      'accent',
      'accentunder',
      'linethickness',
      'open',
      'close',
      'separators',
    ]) {
      if (node.hasAttribute(attr)) out.setAttribute(attr, node.getAttribute(attr)!);
    }
  for (const child of node.childNodes) out.append(copySymbol(child));
  return out;
}
export function mathSymbol(node: Element) {
  const math = node.localName === 'math' ? node : node.querySelector('math');
  const original = mathSource(node);
  const source = original || math?.textContent || node.textContent || '公式';
  return {
    source,
    build() {
      if (!math) return make('code', source);
      const copy = copySymbol(math);
      if (original && copy instanceof Element) copy.setAttribute('alttext', original);
      return copy;
    },
  };
}
export function illustration(node: Element) {
  const label = node.getAttribute('alt') || node.querySelector('title')?.textContent || '图见原文';
  const src = node instanceof HTMLImageElement ? node.currentSrc || node.src : '';
  if (node.localName !== 'img' || !/^https?:\/\//i.test(src)) return make('span', '〔' + label + '〕');
  const img = make('img');
  img.alt = label;
  img.loading = 'lazy';
  img.referrerPolicy = 'no-referrer';
  for (const attr of ['width', 'height'])
    if (node.hasAttribute(attr)) img.setAttribute(attr, node.getAttribute(attr)!);
  img.src = src;
  return img;
}
export function extract(nodes: Node[]) {
  const symbols: SymbolRef[] = [];
  const keep = (hint: string, build: () => Node) => {
    const id = symbols.push({ hint: hint.trim().slice(0, 1000), build });
    return '⟦' + id + '⟧';
  };
  function read(n: Node): string {
    if (n instanceof Text) return n.data.replace(tex, (s) => keep(s, () => make('code', s)));
    if (!(n instanceof Element)) return '';
    // Codeforces MathJax v2 emits preview + visible frame + math/tex script.
    // Treat the three as one symbol. The assistive MathML keeps fractions and indices.
    if (n.matches(visualMath)) {
      const { source, build } = mathSymbol(n);
      return keep(source, build);
    }
    if (n.matches(mathScript)) {
      if (n.previousElementSibling?.matches(visualMath)) return '';
      return keep(n.textContent || '', () => make('code', n.textContent));
    }
    if (n.matches(skipSelector + ',script') || hiddenByStyle(n)) return '';
    if (n.matches('.rated-user,a[href*="/profile/"]')) {
      const handle = n.textContent;
      return keep('保留原用户名', () => make('span', handle));
    }
    if (n.matches('.tex-span,code,tt,.tt,var,sub,sup'))
      return keep(n.textContent || '', () => copySymbol(n));
    if (n.matches('img,svg')) {
      const label = n.getAttribute('alt') || n.querySelector('title')?.textContent || '图见原文';
      return keep(label, () => illustration(n));
    }
    if (n.localName === 'br') return '\n';
    return Array.from(n.childNodes, read).join('');
  }
  const text = nodes
    .map(read)
    .join('')
    .replace(/[ \t\r\n]+/g, ' ')
    .trim();
  return { text, symbols };
}
