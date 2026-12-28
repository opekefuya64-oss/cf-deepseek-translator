import { hiddenByStyle } from '../../utils/dom';
export function finalVerdict(cell: HTMLElement) {
  const visible = (selector: string) =>
    [...cell.querySelectorAll(selector)].filter(
      (node) =>
        !node.closest('[hidden],[aria-hidden="true"]') &&
        node.getClientRects().length &&
        !hiddenByStyle(node),
    );
  const text = cell.innerText.trim().replace(/\s+/g, ' ');
  if (/^(?:pretests passed|passed pretests|предтесты пройдены|预测试通过)(?=\s|[.!，。]|$)/i.test(text))
    return null;
  // The live verdict text can update while the wrapper still has an older verdict value.
  if (
    /^(?:wrong answer|(?:time|memory|idleness) limit exceeded|compilation error|runtime error|presentation error|judg(?:e)?ment failed|partially accepted|rejected|skipped|hacked|challenged)\b|^(?:неправильный ответ|ошибка компиляции|ошибка выполнения|превышено ограничение|答案错误|编译错误|运行错误|运行超时|超出时间限制|超出内存限制)/i.test(
      text,
    ) ||
    /^(?:wa|tle|mle|ce|re|pe|ile)$/i.test(text)
  )
    return 'other';
  if (/^(?:AC|Accepted|Принято|通过)$/i.test(text)) return 'ac';
  if (
    /^(?:in queue|running|testing|judging|waiting|submitted|в очереди|выполняется|тестируется|排队|评测中)/i.test(
      text,
    ) ||
    cell.matches('.verdict-running,.verdict-waiting') ||
    visible('.verdict-running,.verdict-waiting').length
  )
    return null;
  const failed =
    /^(FAILED|PARTIAL|COMPILATION_ERROR|RUNTIME_ERROR|WRONG_ANSWER|PRESENTATION_ERROR|TIME_LIMIT_EXCEEDED|MEMORY_LIMIT_EXCEEDED|IDLENESS_LIMIT_EXCEEDED|SECURITY_VIOLATED|CRASHED|INPUT_PREPARATION_CRASHED|CHALLENGED|SKIPPED|REJECTED|WA|TLE|MLE|CE|RE|PE|ILE)$/;
  const codeNode = visible('[submissionverdict],[data-verdict]')[0] || cell;
  const code = (codeNode.getAttribute('submissionverdict') || codeNode.getAttribute('data-verdict') || '')
    .trim()
    .toUpperCase()
    .replace(/[ -]+/g, '_');
  if (
    failed.test(code) ||
    cell.matches('.verdict-rejected,.verdict-failed') ||
    visible('.verdict-rejected,.verdict-failed,.verdict-wrong-answer').length
  )
    return 'other';
  if (
    /^(OK|AC|ACCEPTED)$/.test(code) ||
    cell.matches('.verdict-accepted') ||
    visible('.verdict-accepted').length
  )
    return 'ac';
  return null;
}
