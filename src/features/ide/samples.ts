export function readPreSampleText(pre?: Element) {
  if (!pre) return '';
  const lines = pre.querySelectorAll('.test-example-line');
  if (lines.length) {
    return [...lines]
      .map((el) => el.textContent)
      .join('\n')
      .replace(/\r\n?/g, '\n')
      .replace(/\n+$/, '');
  }
  const clone = pre.cloneNode(true) as Element;
  clone.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  return (clone.textContent || '').replace(/\r\n?/g, '\n').replace(/^\n/, '').replace(/\n+$/, '');
}
export function extractProblemSamples(statement: Element) {
  const inputs = [...statement.querySelectorAll('.sample-test .input pre')];
  const outputs = [...statement.querySelectorAll('.sample-test .output pre')];
  const count = Math.max(inputs.length, outputs.length);
  const list = [];
  for (let i = 0; i < count; i++) {
    list.push({
      label: '样例 ' + (i + 1),
      input: readPreSampleText(inputs[i]),
      expected: readPreSampleText(outputs[i]),
      custom: false,
    });
  }
  return list;
}
export function normalizeSampleLines(text: string) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/\n+$/, '');
}
export function compareSampleOutput(actual: string, expected: string): 'done' | 'pass' | 'fail' {
  if (!String(expected || '').trim()) return 'done';
  return normalizeSampleLines(actual) === normalizeSampleLines(expected) ? 'pass' : 'fail';
}
