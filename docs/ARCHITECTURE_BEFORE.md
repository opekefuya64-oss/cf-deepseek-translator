# 1.14.1 重构前审计

基线为 main 7b7a46e5bd1297356674340a3e29ed7b4dde1f9d，独立浅克隆，git status -sb 无改动。仓库只含 MIT LICENSE、README、脚本和安装包。脚本 9,355 行、900,743 字节，SHA-256 为 f9911ed57adf1178e585de8b7d77520baac6c30908c1045f7f4f0107f08ada64。ZIP 499,996 字节，三个成员共用元数据名称，user.js 与根脚本一致，options.json 包含原 uuid、启用和禁更策略、DOM 沙箱及 Raw 链接，storage.json 仅 ts=0 和空 data。

## 入口、依赖、挂载与状态

| 原行 | 功能和依赖 | 状态及风险 |
|---|---|---|
| 1–61, 2363–2408, 3785–3831 | IIFE → createLiquidGlass → startNightTheme → 根节点及样式。DOMContentLoaded 或立即 initialize → 菜单、音效、提交、汉化和阅读扫描。夜间按钮位于 #header .lang-chooser 或 #pageContent/body | 常量、uiThemes、glass、bundledSounds、样式函数均为闭包级。无 ESM 环，未向 window 暴露变量，但 settings → glass → settings 与工具栏 → IDE → 翻译回调形成隐式双向依赖。初始化抛错会截断后续功能 |
| 62–1235 | 玻璃页样式、Shadow 样式、displacement 生成圆角法线位移、lensFor 挂 SVG、illumination 帧更新。register 以宿主关联元素，sync 开关全站材质，reconcile 处理菜单和移除节点 | surfaces 弱引用、mounted 强引用、maps 10 张，serial、enabled、vars、current、draft、ready、appearanceButton、repairNight、媒体查询和页面背景。单图 30 万像素，最多 3 处；每个光学表面重复计算曲线。壁纸与 IDE、预览各有 closed root，图片导入有 revision，存储前比较原档。碎片化重排、断开的宿主及异步解码需回归 |
| 1236–1419 | own 标记与 DOM 工厂、路径、提交 URL、洛谷匿名 JSON、题面工具栏异步替换按钮 | 路径正则，luoguPending 按 pid 合并，缓存可降级。Gym、group、非主站题库不查 |
| 1420–1752 | 题号提示挂表单之前，识别下拉联动及已有选择，传递语言代码、编辑器开关、自测。语言取内联、同源页或内置，模板支持五类 | ideTransferApplied 弱集合、语言模板常量；旧版自测表单匹配宽、过早清理跨页传递和表单延迟是边界。语言请求关闭后仍可运行 |
| 1753–2362 | 样例和对比 → Custom Invocation，分屏 host 在 body，closed root、顶栏、题面克隆及 runner | closeIde、局部草稿计时、语言、行号、光标、拖动、运行控制器。427 行函数，重复构造提交 URL。轮询每次注册 abort，完成未移除；切换页面和关闭期间注意延迟回调 |
| 2409–2614 | 夜间修复 → body 的中性色测量和属性标记。汉化用 sectionLabels、chineseHeadings、uiLabels、报名映射与选择器，避开用户内容和命名 submit 值 | pending Set 去嵌套二次遍历；排除菜单动态样式、等级、状态和公式。CSS 中有大量 !important 与全站规则，改动顺序会影响玻璃。旧补丁只撤标记 |
| 2615–3010 | readRows → extract → 公式、行内码、图和用户名占位 → pieces → packetize → callApi → valid → cachePut → renderTranslation → clipboardText | 共享选择器、标签白名单、全局正则、提示词、报名术语。固定标题保留索引。模型输出仅文本，图片和链接限 HTTP(S)。缓存按原始 JSON 签名，64 项且 350000 字符，不设 TTL。翻译前后再次提取防页面变化 |
| 3011–3255, 3541–3784 | shell 创建 closed root。工具栏位于题面和博文前，评论内按需创建，译文插在内容起始处；设置 dialog 宿主挂 body | closeSettings、installed 弱集合、firstOffered、各工具栏局部忙碌和源快照。移除题面未必移除兄弟工具栏。设置预览与保存分离，旧 emphasized 与 apple 是兼容入口。样式及业务同文件 |
| 3256–3540, 3832–9355 | 内置、自选及回退音效 → Web Audio。跟踪 submit/formdata，经作者、题号、时间、状态行匹配，终态播放或附手动按钮 | soundContext、playingSound、playingId 与待评测记录。观察器仅待处理时开启，过期靠下一次变动断开。两段 Base64 占用 5500 余行 |

## 权限、网络和持久化

四个 HTTPS match 覆盖 codeforces.com、codeforc.es 和各自子域。noframes，document-start，DOM，updateURL/downloadURL none。GM_getValue、GM_setValue、GM_deleteValue、GM_registerMenuCommand、GM.setClipboard、GM_xmlhttpRequest。connect 仅 api.deepseek.com、www.luogu.com.cn。剪贴板回退 navigator.clipboard。

* 匿名 POST /chat/completions 带授权和当前批次，禁止重定向，90 秒中止。匿名 GET 洛谷 /problem/CF… 10 秒。无 Key 时可仅保存外观。
* 同源 GET scope/customtest、/problemset/customtest 获取语言，POST /data/customtest 提交自测和轮询，携带会话与 CSRF。提交仅导航和预填。站点原图可在译文中按需加载，壁纸和音效不出站。
* GM 前缀 cfds. 下有 key、model、cache.v1、translationStyle、nightMode、uiTheme、glass.light.v1、glass.dark.v1、luogu.v1（256 项，缺题 12h、无中文 24h、有中文 7d）、ide.draft.v1（100 题）、ide.lang.v1、ide.langs.v1（24h）、ide.fontSize.v1、ide.transfer.v1（15min）、verdictSounds、verdictSoundDefaults。
* 同前缀 sessionStorage 有 recentProblem（1h）、pendingVerdict.v1（3min，匹配 ID 后 24h）、lastVerdictSound。没有 localStorage 读写，也没有跨页数据迁移。

## 原始注册位置

以下为静态调用点，非运行实例数。body 分发与夜间属性修复、表单等待、评测、根节点启动分开。IDE 快捷键需随窗口注销，玻璃 signal 需释放动画、交互、视区及尺寸观察。没有 setInterval。CSS 动画还包含 lg-in、lg-fade，受降动效及媒体条件约束。

### 事件

- L647  ``image.addEventListener('error',() => { last = ''; clear(); },{signal});``
- L688  ``signal.addEventListener('abort',() => {``
- L713  ``for (const type of ['pointermove','pointerdown']) el.addEventListener(type,move,{passive:true,signal});``
- L714  ``for (const type of ['pointerleave','pointercancel']) el.addEventListener(type,reset,{signal});``
- L715  ``el.addEventListener('pointerup',e => { if (e.pointerType === 'touch') reset(); },{signal});``
- L716  ``signal.addEventListener('abort',() => {``
- L976  ``input.addEventListener('input',() => {``
- L1010  ``btn.addEventListener('click',() => { stopRead(); p.paper = name; render(true); });``
- L1016  ``apply.addEventListener('click',() => { stopRead(); p.paper = 'solid'; render(true); });``
- L1018  ``custom.addEventListener('input',() => {``
- L1025  ``pick.addEventListener('click',() => file.click());``
- L1026  ``file.addEventListener('change',async () => {``
- L1039  ``del.addEventListener('click',() => {``
- L1042  ``reset.addEventListener('click',() => {``
- L1047  ``all.addEventListener('click',() => { stopRead(); Object.assign(p,defaults(dark)); render(true); });``
- L1171  ``for (const media of [opaque,quiet]) media.addEventListener?.('change',watchMedia);``
- L1194  ``appearanceButton.addEventListener('click',() => settings(null,true));``
- L1382  ``el.addEventListener('click', () => check(true));``
- L1389  ``el.addEventListener('click', () => check(true));``
- L1429  ``window.addEventListener('pageshow', remember);``
- L1540  ``apply.addEventListener('click', () => { override = true; start(); });``
- L1541  ``document.addEventListener('input', event => {``
- L1842  ``signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('已取消', 'AbortError')); }, {once:true});``
- L2109  ``btn.addEventListener('click', () => { activeTab = idx; renderTabs(); renderIo(); });``
- L2133  ``stdinBox.addEventListener('input', () => { samples[activeTab].input = stdinBox.value; });``
- L2134  ``expBox.addEventListener('input', () => { samples[activeTab].expected = expBox.value; });``
- L2135  ``codeArea.addEventListener('scroll', () => { gutter.scrollTop = codeArea.scrollTop; });``
- L2136  ``codeArea.addEventListener('input', () => { syncGutter(); updateCursor(); scheduleSave(); });``
- L2137  ``codeArea.addEventListener('click', updateCursor);``
- L2138  ``codeArea.addEventListener('keyup', updateCursor);``
- L2140  ``codeArea.addEventListener('keydown', e => {``
- L2216  ``langSel.addEventListener('change', () => {``
- L2220  ``tplBtn.addEventListener('click', () => {``
- L2231  ``fsDown.addEventListener('click', () => setFs(fontSize - 1));``
- L2232  ``fsUp.addEventListener('click', () => setFs(fontSize + 1));``
- L2233  ``toggleStmtBtn.addEventListener('click', () => { showTranslated = !showTranslated; renderStatement(); });``
- L2234  ``transNowBtn.addEventListener('click', async () => {``
- L2244  ``openCustomBtn.addEventListener('click', stageCustomTransfer);``
- L2302  ``runCurBtn.addEventListener('click', () => runIndices([activeTab]));``
- L2303  ``runAllBtn.addEventListener('click', () => {``
- L2307  ``stopBtn.addEventListener('click', () => runController?.abort());``
- L2308  ``submitBtn.addEventListener('click', () => {``
- L2323  ``splitter.addEventListener('pointerdown', e => {``
- L2328  ``splitter.addEventListener('pointermove', e => {``
- L2335  ``splitter.addEventListener('pointerup', endDrag);``
- L2336  ``splitter.addEventListener('pointercancel', endDrag);``
- L2343  ``window.addEventListener('keydown', onGlobalKey);``
- L2353  ``exitBtn.addEventListener('click', close);``
- L2402  ``toggle.addEventListener('click', () => {``
- L2795  ``signal.addEventListener('abort', cancel, {once:true});``
- L2989  ``copy.addEventListener('click', async () => {``
- L3342  ``change.addEventListener('click', () => choose.click());``
- L3343  ``choose.addEventListener('change', updateName);``
- L3344  ``preview.addEventListener('click', async () => {``
- L3425  ``retry.addEventListener('click', start);``
- L3528  ``document.addEventListener('submit', trackSubmission, true);``
- L3530  ``document.addEventListener('formdata', trackSubmission, true);``
- L3572  ``themeOptions.addEventListener('change', () => {``
- L3599  ``styleOptions.addEventListener('change', () => applyStyle(preview, selectedStyle()));``
- L3612  ``forget.addEventListener('click',() => { GM_deleteValue(KEY); close(); });``
- L3642  ``form.addEventListener('submit', e => { e.preventDefault(); storeThen(!!onTranslate); });``
- L3643  ``justSave.addEventListener('click',() => storeThen(false));``
- L3644  ``later.addEventListener('click',close);``
- L3645  ``dlg.addEventListener('cancel',e => { e.preventDefault(); close(); });``
- L3678  ``launch.addEventListener('click', () => {``
- L3704  ``ideBtn.addEventListener('click', () => openIdeMode(problem, target, () => (target.contains(state.panel) ? state.panel : null), start));``
- L3780  ``translate.addEventListener('click',start);``
- L3781  ``configure.addEventListener('click',() => settings(null));``
- L3802  ``document.addEventListener('visibilitychange', () => {``
- L3805  ``window.addEventListener('pageshow', syncAppearance);``
- L3827  ``document.addEventListener('DOMContentLoaded', initialize, {once:true});``

### 观察器

- L677  ``const observer = new ResizeObserver(() => {``
- L1152  ``viewport = new IntersectionObserver(([entry]) => {``
- L1457  ``const observer = new MutationObserver(check);``
- L1670  ``const observer = new MutationObserver(tryFill);``
- L2375  ``const observer = new MutationObserver(() => {``
- L2467  ``const observer = new MutationObserver(records => {``
- L3532  ``const observer = new MutationObserver(() => {``
- L3808  ``new MutationObserver(records => {``

### 延时与帧

- L684  ``timer = setTimeout(update,90);``
- L707  ``if (!frame) frame = requestAnimationFrame(render);``
- L1076  ``if (!frame) frame = requestAnimationFrame(() => {``
- L1523  ``if (input !== field) { setTimeout(check, 0); return; }``
- L1553  ``timeout = setTimeout(() => {``
- L1642  ``setTimeout(fillSource, 80);``
- L1672  ``const timeout = setTimeout(() => observer.disconnect(), 10_000);``
- L1841  ``const timer = setTimeout(resolve, poll === 1 ? 450 : 700);``
- L2097  ``saveTimer = setTimeout(saveDraftNow, 250);``
- L2461  ``timer = setTimeout(() => {``
- L2796  ``timer = setTimeout(() => { fail('DeepSeek 响应超时，请重试。'); handle?.abort(); }, 90000);``
- L3005  ``reset = setTimeout(() => { copy.textContent = label; }, 2200);``

### 闭合根

- L784  ``const root = host.attachShadow({mode:'closed'});``
- L1939  ``const root = host.attachShadow({mode:'closed'});``
- L3253  ``const root = host.attachShadow({mode:'closed'});``

## 静态资源

- ac.wav，209366 字节，SHA-256 34ccc41eaf65e733291dde02d3468287a11b05e27540912f3f550552c2d85bac
- other.mp3，245183 字节，SHA-256 a12d8fde0decbe7aebe567b70a2cda7e394cc45d3b5c60dc1b8ac999f14b3357
- themes/liquid-glass/page，L67–312，119 处 !important
- themes/liquid-glass/shadow，L315–586，11 处 !important
- features/ide/styles，L1874–1933，4 处 !important
- features/translation/styles，L3012–3052，4 处 !important
- themes/classic/styles，L3056–3069，1 处 !important
- themes/antigravity/styles，L3070–3083，0 处 !important
- themes/night/styles，L3084–3213，67 处 !important
- themes/antigravity/night，L3214–3226，0 处 !important
- L3230–3251 为工具栏和设置共享皮肤，L3793 为懒加载评论按钮。夜间媒体块在 L3227 关闭。另有 SVG、内置纯色以及运行期 Canvas，无外部字体或音效下载。
