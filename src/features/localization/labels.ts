export const sectionLabels = new Map(
  Object.entries({
    Input: '输入',
    Output: '输出',
    Note: '说明',
    Notes: '说明',
    Examples: '样例',
    Example: '样例',
    Interaction: '交互方式',
    Scoring: '评分',
    Hacks: '构造测试数据',
    Explanation: '解释',
    'Входные данные': '输入',
    'Выходные данные': '输出',
    Примечание: '说明',
    Примечания: '说明',
    Пример: '样例',
    Примеры: '样例',
    Взаимодействие: '交互方式',
  }).map(([label, zh]) => [label.toLowerCase(), zh]),
);
export const chineseHeadings = new Set(sectionLabels.values());
