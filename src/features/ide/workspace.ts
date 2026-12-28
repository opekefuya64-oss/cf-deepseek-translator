import { type Language, type Draft } from '../../core/records';
import { make, button } from '../../utils/dom';
import { savedStyle, applyStyle } from '../../core/preferences';
import { type Problem } from '../../platform/codeforces/routes';
import { DEFAULT_IDE_LANGS, savedIdeLang, cachedIdeLangs } from '../../platform/codeforces/language';

export function createWorkspace(
  problem: Problem,
  root: ShadowRoot,
  draft: Draft | null,
  showTranslated: boolean,
) {
  const topbar = make('div', null, 'topbar');
  const topLeft = make('div', null, 'top-left');
  const titleEl = make('span', problem.code + ' · IDE', 'ide-title');
  const toggleStmtBtn = button(showTranslated ? '原文' : '译文');
  const langSel = make('select');
  langSel.setAttribute('aria-label', '编程语言');
  const fillLangSelect = (items: Language[], preferred?: string) => {
    const currentVal = preferred || langSel.value || draft?.lang || savedIdeLang();
    langSel.replaceChildren();
    for (const item of items) langSel.add(new Option(item.name, item.id));
    langSel.value = String(currentVal);
    if (langSel.selectedIndex < 0) langSel.selectedIndex = 0;
  };
  fillLangSelect(cachedIdeLangs() || DEFAULT_IDE_LANGS, draft?.lang || savedIdeLang());
  const tplBtn = button('模板');
  const fsDown = button('A-');
  fsDown.title = '减小字号';
  const fsUp = button('A+');
  fsUp.title = '增大字号';
  topLeft.append(titleEl, toggleStmtBtn);

  toggleStmtBtn.dataset.switch = '';
  const topRight = make('div', null, 'top-right');
  const runAllBtn = button('运行样例', 'run-btn');
  const runCurBtn = button('运行当前', 'run-current');
  const stopBtn = button('停止');
  stopBtn.hidden = true;
  const submitBtn = button('提交', 'submit-btn');
  const exitBtn = button('退出');
  exitBtn.dataset.exit = '';
  stopBtn.dataset.cancel = '';
  topRight.append(langSel, tplBtn, fsDown, fsUp, runCurBtn, runAllBtn, stopBtn, submitBtn, exitBtn);
  topbar.append(topLeft, topRight);

  const workspace = make('div', null, 'workspace');
  const leftPane = make('div', null, 'left-pane');
  const leftHead = make('div', null, 'pane-head');
  const leftTitle = make('span', '题面');
  const leftActions = make('div', null, 'top-right');
  const transNowBtn = button('翻译', 'translate-now');
  leftActions.append(transNowBtn);
  leftHead.append(leftTitle, leftActions);
  const stmtScroll = make('div', null, 'statement-scroll');
  applyStyle(stmtScroll, savedStyle());
  leftPane.append(leftHead, stmtScroll);

  const splitter = make('div', null, 'splitter');
  const rightPane = make('div', null, 'right-pane');
  const editorWrap = make('div', null, 'editor-wrap');
  const gutter = make('div', '1', 'gutter');
  const codeArea = make('textarea', null, 'code-area');
  codeArea.spellcheck = false;
  codeArea.wrap = 'off';
  codeArea.setAttribute('aria-label', '代码编辑器');
  codeArea.placeholder = '// 在此编写代码，或点上方「模板」插入框架';
  codeArea.value = draft?.code ?? '';
  editorWrap.append(gutter, codeArea);

  const editorStatus = make('div', null, 'editor-status');
  const draftStatus = make('span', draft?.code ? '已加载草稿' : '草稿自动保存');
  const cursorStatus = make('span', 'Ln 1, Col 1');
  editorStatus.append(draftStatus, cursorStatus);

  const runner = make('div', null, 'runner');
  const tabBar = make('div', null, 'tab-bar');
  const verifyBanner = make('div', null, 'verify-banner');
  verifyBanner.hidden = true;
  const verifyMsg = make('span');
  const openCustomBtn = make('a', '打开 Custom Invocation', 'ide-link');
  openCustomBtn.href = new URL(problem.scope + '/customtest', location.origin).href;
  openCustomBtn.target = '_blank';
  openCustomBtn.rel = 'noopener noreferrer';
  verifyBanner.append(verifyMsg, openCustomBtn);

  const ioGrid = make('div', null, 'io-grid');
  const inCol = make('div', null, 'io-col');
  const inLabel = make('div', null, 'io-label');
  inLabel.append(make('span', '输入 (stdin)'));
  const stdinBox = make('textarea', null, 'io-box');
  stdinBox.setAttribute('aria-label', '输入 (stdin)');
  stdinBox.spellcheck = false;
  inCol.append(inLabel, stdinBox);

  const expCol = make('div', null, 'io-col');
  const expLabel = make('div', null, 'io-label');
  expLabel.append(make('span', '期望输出'));
  const expBox = make('textarea', null, 'io-box');
  expBox.setAttribute('aria-label', '期望输出');
  expBox.spellcheck = false;
  expCol.append(expLabel, expBox);

  const outCol = make('div', null, 'io-col');
  outCol.style.gridColumn = '1 / -1';
  const outLabel = make('div', null, 'io-label');
  const outTitle = make('span', '运行输出');
  const verdictChip = make('span', '', 'verdict-chip');
  verdictChip.setAttribute('role', 'status');
  outLabel.append(outTitle, verdictChip);
  const outBox = make('pre', '', 'io-box io-out');
  outCol.append(outLabel, outBox);
  ioGrid.append(inCol, expCol, outCol);
  runner.append(tabBar, verifyBanner, ioGrid);

  rightPane.append(editorWrap, editorStatus, runner);
  workspace.append(leftPane, splitter, rightPane);
  root.append(topbar, workspace);

  return {
    topbar,
    toggleStmtBtn,
    langSel,
    fillLangSelect,
    tplBtn,
    fsDown,
    fsUp,
    runAllBtn,
    runCurBtn,
    stopBtn,
    submitBtn,
    exitBtn,
    workspace,
    leftPane,
    leftTitle,
    transNowBtn,
    stmtScroll,
    splitter,
    gutter,
    codeArea,
    draftStatus,
    cursorStatus,
    tabBar,
    verifyBanner,
    verifyMsg,
    openCustomBtn,
    stdinBox,
    expBox,
    outBox,
    verdictChip,
  };
}
