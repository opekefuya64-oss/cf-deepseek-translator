import { IDE_LANG_KEY, IDE_FONT_SIZE_KEY } from '../../core/config';
import { storage } from '../../core/storage';
import { Scope } from '../../core/lifecycle';
import { own, owned, make, button } from '../../utils/dom';
import { type Problem, submitUrl } from '../../platform/codeforces/routes';
import { IDE_TEMPLATES, ideLangFamily } from './templates';
import { readIdeDraft, writeIdeDraft } from './drafts';
import { savedIdeLang, fetchIdeLangs } from '../../platform/codeforces/language';
import { extractProblemSamples } from './samples';
import { saveIdeTransfer } from '../submission/transfer';
import { bindEditor } from './editor';
import { bindSplitter } from './splitter';
import { type RunState, runSample } from './runner';
import { createWorkspace } from './workspace';
import { type SurfacePort } from '../../themes/types';
import ideCss from './styles.css';
import translationCss from '../translation/styles.css';
export function createIde(theme: SurfacePort, isSettingsOpen: () => boolean) {
  let closeIde: (() => void) | null = null;
  let currentHost: HTMLElement | null = null;
  function openIdeMode(
    problem: Problem,
    statement: Element,
    getTranslationPanel: () => HTMLElement | null,
    startTranslate: (signal?: AbortSignal) => Promise<void>,
    translation: { status: HTMLElement; stop: HTMLButtonElement },
  ) {
    const scope = new Scope();
    if (closeIde) closeIde();
    const host = owned(make('div'));
    const root = host.attachShadow({ mode: 'closed' });
    root.append(make('style', translationCss + '\n' + ideCss));
    const draft = readIdeDraft(problem.path);
    let fontSize = Number(storage.get(IDE_FONT_SIZE_KEY, 13)) || 13;
    host.style.setProperty('--ide-fs', fontSize + 'px');

    const samples = extractProblemSamples(statement);
    samples.push({ label: '自定义', input: '', expected: '', custom: true });
    const results: RunState[] = samples.map(() => ({ status: 'idle', output: '', stat: '', message: '' }));
    let activeTab = 0;
    let showTranslated = !!getTranslationPanel();
    let runController: AbortController | null = null;
    let running = false;

    const {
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
    } = createWorkspace(problem, root, draft, showTranslated);

    topbar.dataset.problem = statement.querySelector('.header .title')?.textContent.trim() || '';
    const renderStatement = () => {
      stmtScroll.replaceChildren();
      const panel = getTranslationPanel();
      transNowBtn.hidden = !!panel;
      toggleStmtBtn.hidden = !panel;
      if (panel && showTranslated) {
        leftTitle.textContent = '中文译文';
        toggleStmtBtn.textContent = '看原文';
        const clone = panel.cloneNode(true) as HTMLElement;
        clone.hidden = false;
        clone.querySelectorAll('.cfds-sample-copy').forEach((el) => el.remove());
        stmtScroll.append(clone);
      } else {
        leftTitle.textContent = '英文原文';
        toggleStmtBtn.textContent = '看译文';
        const clone = statement.cloneNode(true) as Element;
        clone
          .querySelectorAll('[' + own + '],.input-output-copier,.source-copier')
          .forEach((el) => el.remove());
        // Site CSS hides the accessibility copy. It does not cross the shadow boundary.
        // Move the native subtree only within our clone, preserving MathML and its attributes.
        for (const frame of clone.querySelectorAll('.MathJax, .MathJax_CHTML, .MathJax_SVG')) {
          const math = frame.querySelector('.MJX_Assistive_MathML math');
          if (math?.childElementCount) {
            if (frame.closest('.MathJax_Display, .MathJax_SVG_Display'))
              math.setAttribute('display', 'block');
            frame.replaceWith(math);
          }
        }
        // An early IDE open can catch v2 after it replaced the source with a TeX script
        // but before it inserted the visual frame. Keep text available during that gap.
        for (const script of clone.querySelectorAll('script[type^="math/tex"]')) {
          if (
            !script.previousElementSibling?.matches(
              'math,.MathJax,.MathJax_CHTML,.MathJax_SVG,.MathJax_Display,.MathJax_SVG_Display',
            )
          ) {
            script.replaceWith(make('code', script.textContent));
          }
        }
        clone.querySelectorAll('script, .MathJax_Preview').forEach((node) => node.remove());
        stmtScroll.append(clone);
      }
    };
    renderStatement();

    // Listen only while opening a problem that is still being typeset.
    if (
      statement.textContent.includes('$$$') ||
      (statement.querySelector('script[type^="math/tex"]') &&
        !statement.querySelector('.MJX_Assistive_MathML math'))
    ) {
      let pending = 0;
      const lateMath = new MutationObserver((records) => {
        if (
          !records.some((r) =>
            Array.from(r.addedNodes).some(
              (n) =>
                n instanceof Element &&
                (n.matches('.MathJax, .MJX_Assistive_MathML, math') ||
                  n.querySelector('.MathJax, .MJX_Assistive_MathML, math')),
            ),
          )
        )
          return;
        clearTimeout(pending);
        pending = window.setTimeout(() => {
          if (showTranslated || scope.signal.aborted) return;
          const top = stmtScroll.scrollTop;
          renderStatement();
          stmtScroll.scrollTop = top;
        }, 120);
      });
      scope.observe(lateMath, statement, { childList: true, subtree: true });
      const expiry = window.setTimeout(() => lateMath.disconnect(), 15000);
      scope.defer(() => {
        clearTimeout(expiry);
        clearTimeout(pending);
      });
    }

    // Keep the reader as the only owner of the request, including when it started before the IDE opened.
    const feedback = make('div', null, 'translation-feedback');
    feedback.setAttribute('role', 'status');
    const cancelTranslation = button('取消', 'cancel-translation');
    cancelTranslation.dataset.cancel = '';
    cancelTranslation.addEventListener('click', () => translation.stop.click(), { signal: scope.signal });
    transNowBtn.after(cancelTranslation);
    stmtScroll.before(feedback);
    const syncTranslation = () => {
      const busy = !translation.stop.hidden;
      cancelTranslation.hidden = !busy;
      transNowBtn.disabled = busy;
      transNowBtn.textContent = busy ? '翻译中…' : '翻译';
      const failed = translation.status.classList.contains('error');
      feedback.hidden = !failed || busy;
      feedback.textContent = failed ? translation.status.textContent : '';
      if (getTranslationPanel() && !transNowBtn.hidden && !busy) {
        showTranslated = true;
        renderStatement();
      }
    };
    const watcher = new MutationObserver(syncTranslation);
    scope.observe(watcher, translation.status, { childList: true });
    watcher.observe(translation.stop, { attributes: true, attributeFilter: ['hidden'] });
    syncTranslation();
    let saveTimer: number | undefined;
    const saveDraftNow = () => {
      clearTimeout(saveTimer);
      const saved = writeIdeDraft(problem.path, { code: codeArea.value, lang: langSel.value });
      draftStatus.textContent = saved ? '已保存草稿' : '草稿保存失败';
    };
    const scheduleSave = () => {
      draftStatus.textContent = '保存中…';
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveDraftNow, 250);
    };
    const statusLabelMap = {
      idle: '',
      running: '…',
      pass: '✓',
      fail: '✗',
      ce: 'CE',
      re: 'RE',
      tle: 'TLE',
      done: '完成',
      verify: '需验证',
      error: '错误',
    };
    const renderTabs = () => {
      tabBar.replaceChildren();
      samples.forEach((s, idx) => {
        const st = results[idx].status;
        const btn = button(s.label, idx === activeTab ? 'tab active' : 'tab');
        if (statusLabelMap[st]) {
          const dot = make('span', ' ' + statusLabelMap[st], 'dot ' + st);
          btn.append(dot);
        }
        btn.addEventListener('click', () => {
          activeTab = idx;
          renderTabs();
          renderIo();
        });
        tabBar.append(btn);
      });
    };
    const renderIo = () => {
      const s = samples[activeTab];
      const r = results[activeTab];
      stdinBox.value = s.input;
      expBox.value = s.expected;
      outBox.textContent = r.message || r.output || '';
      const chipText =
        {
          idle: '',
          running: r.stat || '运行中…',
          pass: '通过' + (r.stat ? ' · ' + r.stat : ''),
          fail: '答案错误' + (r.stat ? ' · ' + r.stat : ''),
          ce: '编译错误',
          re: '运行错误' + (r.stat ? ' · ' + r.stat : ''),
          tle: '超时' + (r.stat ? ' · ' + r.stat : ''),
          done: '已运行' + (r.stat ? ' · ' + r.stat : ''),
          verify: '未验证',
          error: '失败',
        }[r.status] || '';
      verdictChip.className = 'verdict-chip ' + r.status;
      verdictChip.textContent = chipText;
    };
    renderTabs();
    renderIo();
    stdinBox.addEventListener('input', () => {
      samples[activeTab].input = stdinBox.value;
    });
    expBox.addEventListener('input', () => {
      samples[activeTab].expected = expBox.value;
    });
    const { syncGutter, updateCursor } = bindEditor(codeArea, gutter, cursorStatus, scheduleSave, {
      save: saveDraftNow,
      all: () =>
        runIndices(samples.map((_, i) => i).filter((i) => !samples[i].custom || samples[i].input.trim())),
      current: () => runIndices([activeTab]),
      close,
    });

    let languageEdited = false;
    langSel.addEventListener('change', () => {
      languageEdited = true;
      try {
        storage.set(IDE_LANG_KEY, langSel.value);
      } catch {}
      saveDraftNow();
    });
    tplBtn.addEventListener('click', () => {
      const fam = ideLangFamily(langSel.selectedOptions[0]?.textContent || '');
      if (codeArea.value.trim() && !confirm('用当前语言模板替换编辑器内容？')) return;
      codeArea.value = IDE_TEMPLATES[fam] || IDE_TEMPLATES.cpp;
      syncGutter();
      updateCursor();
      saveDraftNow();
      codeArea.focus();
    });
    const setFs = (next: number) => {
      fontSize = Math.max(11, Math.min(20, next));
      host.style.setProperty('--ide-fs', fontSize + 'px');
      try {
        storage.set(IDE_FONT_SIZE_KEY, fontSize);
      } catch {}
    };
    fsDown.addEventListener('click', () => setFs(fontSize - 1));
    fsUp.addEventListener('click', () => setFs(fontSize + 1));
    toggleStmtBtn.addEventListener('click', () => {
      showTranslated = !showTranslated;
      renderStatement();
    });
    transNowBtn.addEventListener('click', () => startTranslate(scope.signal));

    const stageCustomTransfer = () => {
      saveDraftNow();
      saveIdeTransfer({
        target: 'customtest',
        path: problem.path,
        scope: problem.scope,
        lang: langSel.value,
        code: codeArea.value,
        input: samples[activeTab]?.input || '',
      });
    };
    openCustomBtn.addEventListener('click', stageCustomTransfer);

    const setRunning = (on: boolean) => {
      running = on;
      runAllBtn.disabled = on;
      runCurBtn.disabled = on;
      stopBtn.hidden = !on;
    };
    async function runIndices(indices: number[]) {
      if (running || !indices.length) return;
      if (!codeArea.value.trim()) {
        results[activeTab] = { status: 'error', output: '', stat: '', message: '请先编写代码。' };
        renderTabs();
        renderIo();
        codeArea.focus();
        return;
      }
      verifyBanner.hidden = true;
      saveDraftNow();
      runController = new AbortController();
      setRunning(true);
      try {
        for (const idx of indices) {
          if (runController.signal.aborted) break;
          activeTab = idx;
          results[idx] = { status: 'running', output: '', stat: '提交中…', message: '' };
          renderTabs();
          renderIo();

          const result = await runSample(
            codeArea.value,
            samples[idx],
            langSel.value,
            runController.signal,
            (msg) => {
              if (scope.signal.aborted) return;
              results[idx].stat = msg;
              if (activeTab === idx) renderIo();
            },
          );
          if (scope.signal.aborted) return;
          results[idx] = result;
          renderTabs();
          renderIo();
          if (result.status === 'verify') {
            verifyMsg.textContent = result.message;
            verifyBanner.hidden = false;
            stageCustomTransfer();
            break;
          }
        }
      } finally {
        runController = null;
        setRunning(false);
      }
    }
    runCurBtn.addEventListener('click', () => runIndices([activeTab]));
    runAllBtn.addEventListener('click', () => {
      const target = samples.map((_, i) => i).filter((i) => !samples[i].custom || samples[i].input.trim());
      runIndices(target.length ? target : [0]);
    });
    stopBtn.addEventListener('click', () => runController?.abort());
    submitBtn.addEventListener('click', () => {
      saveDraftNow();
      saveIdeTransfer({
        target: 'submit',
        path: problem.path,
        scope: problem.scope,
        lang: langSel.value,
        code: codeArea.value,
      });
      location.href = submitUrl(problem);
    });
    bindSplitter(splitter, workspace, leftPane, scope.signal);

    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const onGlobalKey = (e: KeyboardEvent) => {
      if (!e.isComposing && e.key === 'Escape' && !isSettingsOpen() && !e.defaultPrevented && !running)
        close();
    };
    window.addEventListener('keydown', onGlobalKey);
    function close() {
      if (scope.signal.aborted) return;
      scope.dispose();
      runController?.abort();
      saveDraftNow();
      window.removeEventListener('keydown', onGlobalKey);
      document.documentElement.style.overflow = prevOverflow;
      theme.unmount(host);
      host.remove();
      closeIde = null;
      currentHost = null;
    }
    exitBtn.addEventListener('click', close);
    closeIde = close;
    currentHost = host;
    document.body.append(host);
    theme.mount(topbar, 'ide');
    codeArea.focus();
    fetchIdeLangs(problem.scope, scope.signal)
      .then((items) => {
        if (!scope.signal.aborted && host.isConnected && items?.length)
          fillLangSelect(items, languageEdited ? langSel.value : draft?.lang || savedIdeLang());
      })
      .catch(() => {});
  }

  return {
    open: openIdeMode,
    reconcile() {
      if (currentHost && !currentHost.isConnected) closeIde?.();
    },
    dispose: () => closeIde?.(),
  };
}
