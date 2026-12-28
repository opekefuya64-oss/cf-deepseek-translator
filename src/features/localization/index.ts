import { own } from '../../utils/dom';
import { sectionLabels } from './labels';

const uiLabels = new Map(sectionLabels);
for (const [zh, ...labels] of [
  ['首页', 'Home', 'Главная'],
  ['热门', 'Top', 'Топ'],
  ['目录', 'Catalog', 'Каталог'],
  ['比赛', 'Contests', 'Соревнования'],
  ['训练场', 'Gym', 'Тренировки'],
  ['题库', 'Problemset', 'Архив'],
  ['小组', 'Groups', 'Группы'],
  ['选手排名', 'Rating', 'Рейтинг'],
  ['课程', 'Edu'],
  ['开发接口', 'API'],
  ['日历', 'Calendar', 'Календарь'],
  ['帮助', 'Help', 'Помощь'],
  ['登录', 'Enter', 'Login', 'Войти'],
  ['注册', 'Register', 'Registration', 'Sign up', 'Зарегистрироваться', 'Регистрация'],
  ['立即注册', 'Register now', 'Sign up now'],
  ['退出登录', 'Logout', 'Выйти'],
  ['主页', 'Main', 'Основные'],
  ['题目', 'Problems', 'Задачи'],
  ['提交', 'Submit', 'Отослать', 'Отправить'],
  ['提交代码', 'Submit Code', 'Отослать решение'],
  ['我的提交', 'My Submissions', 'Мои посылки'],
  ['提交记录', 'Submissions', 'Посылки'],
  ['评测状态', 'Status', 'Статус'],
  ['排行榜', 'Standings', 'Положение'],
  ['好友排名', 'Friends Standings'],
  ['自定义测试', 'Custom test', 'Custom invocation', 'Запуск'],
  ['挑战', 'Hacks', 'Взломы'],
  ['房间', 'Room', 'Комната'],
  ['参赛者', 'Participants', 'Участники'],
  ['统计', 'Statistics', 'Статистика'],
  ['题解', 'Tutorial', 'Editorial', 'Разбор'],
  ['复制', 'Copy', 'Копировать'],
  ['已复制', 'Copied', 'Copied!', 'Скопировано', 'Скопировано!'],
  ['复制到剪贴板', 'Copy to clipboard'],
  ['复制输入', 'Copy input'],
  ['复制输出', 'Copy output'],
  ['筛选', 'Filter', 'Apply filter', 'Фильтровать'],
  ['添加标签', 'Add tag', 'Добавить тег'],
  ['搜索', 'Search', 'Искать'],
  ['重置', 'Reset', 'Сбросить'],
  ['运行', 'Run', 'Запустить'],
  ['保存', 'Save', 'Сохранить'],
  ['取消', 'Cancel', 'Отмена'],
  ['关闭', 'Close', 'Закрыть'],
  ['上一页', 'Previous', 'Prev'],
  ['下一页', 'Next'],
  ['报名练习', 'Register for practice'],
  ['比赛报名', 'Contest registration', 'Регистрация на соревнование'],
  [
    '报名参赛',
    'Register for the contest',
    'Register for contest',
    'Register for the round',
    'Зарегистрироваться на соревнование',
  ],
  ['虚拟参赛', 'Virtual participation', 'Virtual contest'],
  ['报名虚拟参赛', 'Register for virtual participation'],
  ['个人主页', 'Profile', 'Профиль'],
  ['博客', 'Blog', 'Blogs', 'Блог'],
  ['博文', 'Entries', 'Blog entries', 'Записи'],
  ['我的博客', 'My blog', 'Мой блог'],
  ['评论', 'Comments', 'Комментарии'],
  ['回复', 'Reply', 'Ответить'],
  ['写评论', 'Write comment', 'Написать комментарий'],
  ['显示归档评论', 'Show archived'],
  ['全文和评论', 'Full text and comments', 'Полный текст и комментарии'],
  ['阅读全文', 'Read more', 'Читать далее'],
  ['展开', 'Show more', 'Expand', 'Развернуть'],
  ['收起', 'Show less', 'Collapse', 'Свернуть'],
  ['近期动态', 'Recent actions', 'Последние действия'],
  ['关注事项', 'Pay attention', 'Обратите внимание'],
  ['选手排名', 'Top rated', 'Топ по рейтингу'],
  ['贡献者排名', 'Top contributors', 'Топ по вкладу'],
  ['查找用户', 'Find user', 'Найти пользователя'],
  ['用户名', 'Handle', 'Хэндл'],
  ['查找', 'Find', 'Найти'],
  ['查看全部', 'View all', 'Показать все'],
  ['国家', 'Countries', 'Страны'],
  ['城市', 'Cities', 'Города'],
  ['组织', 'Organizations', 'Организации'],
  ['直播', 'Streams', 'Трансляции'],
  ['最新', 'Recent', 'Новые'],
  ['收藏', 'Favourites', 'Favorites', 'Избранное'],
  ['时间限制', 'Time limit per test', 'Ограничение по времени на тест'],
  ['内存限制', 'Memory limit per test', 'Ограничение по памяти на тест'],
  ['输入', 'Ввод'],
  ['输出', 'Вывод'],
]) {
  for (const label of labels) uiLabels.set(label.toLowerCase(), zh);
}

const statementLabels =
  '.problem-statement .property-title,.problem-statement .section-title,.sample-test .title,.input-output-copier';
const contestSignupPath =
  /\/(?:contestRegistration|gymRegistration)(?:\/|$)|\/(?:contest|gym)\/\d+\/(?:register|registration|virtual)(?:\/|$)/i;
const contestSignupLinks =
  'a:is([href*="contestRegistration/" i],[href*="gymRegistration/" i]),a:is([href*="/contest/"],[href*="/gym/"]):is([href*="/regist" i],[href*="/virtual" i])';
const contestSignupLabels = new Map([
  ['register', '报名'],
  ['registration', '报名'],
  ['sign up', '报名'],
  ['зарегистрироваться', '报名'],
  ['регистрация', '报名'],
  ['register now', '立即报名'],
  ['sign up now', '立即报名'],
  ['registered', '已报名'],
  ['cancel registration', '取消报名'],
  ['unregister', '取消报名'],
  ['отменить регистрацию', '取消报名'],
]);
function isContestSignup(element: Element) {
  const link = element.closest<HTMLAnchorElement>('a[href]');
  if (link && !/^(?:#|javascript:|$)/i.test(link.getAttribute('href')!.trim())) {
    const codeforcesLink =
      link.origin === location.origin || /(^|\.)(codeforces\.com|codeforc\.es)$/i.test(link.hostname);
    return codeforcesLink && contestSignupPath.test(link.pathname);
  }
  if (element.closest('.enter-or-register-box,.lang-chooser')) return false;
  const field = element.closest<HTMLInputElement | HTMLButtonElement>('button,input');
  const form = field?.form || element.closest('form');
  const target = field?.getAttribute('formaction') ?? form?.getAttribute('action');
  if (target) {
    try {
      const path = new URL(target, document.baseURI).pathname;
      if (contestSignupPath.test(path)) return true;
      if (/^\/register\/?$/i.test(path)) return false;
    } catch {
      return false;
    }
  }
  return (
    contestSignupPath.test(location.pathname) ||
    /\/(?:contests(?:\/|$)|(?:contest|gym)\/\d+(?:\/|$))/i.test(location.pathname) ||
    !!element.closest('tr[data-contestid]')
  );
}
export const uiControls = [
  '.menu-list a',
  '.second-level-menu-list a',
  'nav a',
  '.pagination a',
  '.lang-chooser a:not([href*="/profile/"])',
  '.enter-or-register-box a:not([href*="/profile/"])',
  'a.button',
  'button',
  '[role="button"]',
  '#sidebar a.addTag',
  '#sidebar a#addTag',
  contestSignupLinks,
  '#sidebar .caption',
  '#sidebar .bottom-links a',
  '#sidebar .handleForm label',
  '.topic .collapsible-topic-options a',
  '.topic > .content > p > a[href*="/blog/entry/"]',
  '.comments > .title',
  '.new-root-comment',
  '.comment-table .reply a',
  'input[type="button"]',
  'input[type="reset"]',
  'input[type="submit"]:not([name])',
  'input[type="submit"][name=""]',
  statementLabels,
].join(',');
export const untouchedUi =
  'pre,code,textarea,svg,math,script,style,.rated-user,[contenteditable]:not([contenteditable="false"]),.ace_editor,.CodeMirror,.monaco-editor,[' +
  own +
  ']';
export function localizeControl(control: Element) {
  if (control.closest(untouchedUi)) return;
  if (
    control.closest('.problem-statement,.ttypography,.comment-content') &&
    !control.matches(statementLabels) &&
    !(control.matches(contestSignupLinks) && isContestSignup(control))
  )
    return;
  const isHeading = control.classList.contains('section-title');
  function localText(value: string, element = control) {
    const label = value.trim();
    const lookup = (word: string) => {
      const key = word.replace(/\s+/gu, ' ').toLowerCase();
      if (contestSignupLabels.has(key) && isContestSignup(element)) return contestSignupLabels.get(key);
      return (isHeading && sectionLabels.get(key)) || uiLabels.get(key);
    };
    const direct = lookup(label);
    if (direct) return value.replace(label, direct);
    // Keep decorative arrows and live comment counts, e.g. "→ Top rated", "Comments (12)".
    const parts = label.match(/^([→«»]\s*)?(.+?)(\s*(?:[→»?:：]|\(\d+\)))?$/u);
    const zh = parts && lookup(parts[2]);
    return zh ? value.replace(label, (parts[1] || '') + zh + (parts[3] || '')) : value;
  }
  for (const attribute of ['title', 'aria-label']) {
    if (!control.hasAttribute(attribute)) continue;
    const value = control.getAttribute(attribute)!,
      zh = localText(value);
    if (zh !== value) control.setAttribute(attribute, zh);
  }
  if (control instanceof HTMLInputElement) {
    // Named submit values participate in the form payload.
    if (
      !['button', 'reset', 'submit'].includes(control.type) ||
      (control.type === 'submit' && control.name)
    )
      return;
    const zh = localText(control.value);
    if (zh !== control.value) control.value = zh;
    return;
  }
  const nodes = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const node = nodes.currentNode as Text;
    if (node.parentElement!.closest(untouchedUi)) continue;
    const zh = localText(node.data, node.parentElement!);
    if (zh !== node.data) node.data = zh;
  }
}
