# 回归测试

## 首次运行与定位

在根目录执行 `npm ci`，然后执行 `npm run check`。需要安装浏览器时使用 `npx playwright install chromium`。功能回归默认使用 Playwright Chromium 或本机 Chrome。视觉回归需单独指定基线。

| 命令 | 覆盖与入口 |
|---|---|
| `npm test` | Vitest + jsdom，读取 tests/fixtures/gm.mjs |
| `npm test -- tests/unit/storage.test.mjs` | 单查兼容读取、过期、容量、读写失败、跨页快照和取消 |
| `npm test -- tests/integration/translation.test.mjs` | 提取、公式、原批次、缓存命中、协议、失败、取消和安全渲染 |
| `npm run package` 与 `npm run verify` | 生成并检查独立脚本和 ZIP |
| `npm run test:e2e` | 用最终根脚本执行 run、lifecycle、navigation、antigravity 四组场景 |
| `npm run test:visual` | 前后 PNG 全量像素比较，三类页面各采样五次 |

## 样本与模拟边界

- `tests/fixtures/reference.json` 保存从 1.14.1 原脚本配合合成页面记录的行为，包括旧请求和题目路径。templates.json 保存原五份模板及其缩进。改业务代码时不要用新结果静默重写旧预期。
- codeforces.html 提供站点外框，在 content 注释处插入 problem.html、archive.html 或自定义的最小片段。保留公式、样例、评论结构和必要属性，切勿复制个人主页、凭据和真实提交。
- 单元测试用 Map 模拟 GM，每次重置，未声明的 GM 网络请求会抛错。集成测试可注入实现 TranslationProvider 的替身或覆盖 GM_xmlhttpRequest 的回调。用假时钟验证超时与取消，错误输出不得含密钥或响应体。
- 浏览器入口 `tests/e2e/harness.mjs` 在文档初始化阶段注入模拟 GM 和打包脚本。独立上下文阻止 Service Worker，所有导航、DeepSeek、洛谷和自测请求都由测试数据处理，未知请求被拦截并记录。find 通过测试专用 WeakMap 查找 closed ShadowRoot 内的控件。生产脚本不暴露此入口。
- `open(browser, { path, values, session, content })` 可传路径、旧 GM 状态、会话快照与 HTML。用返回的 click、val 和 page 等待明确状态。结束时调用 close，检查页面异常、静态模块警告和意外请求。测试账号和密钥全部为占位值。
- 新增规则时至少覆盖一次成功、一次失败和一个边界。UI 流程用最终成品测试，检查 DOM、请求次数和退出后资源。新缓存需覆盖命中、损坏、容量以及明确的过期边界。翻译缓存原本无时间过期，洛谷与语言缓存另测 TTL。
- navigation.mjs 运行实际前进后退和双标签页，GM 只转送两项外观值。如果无头浏览器一直将两页视为可见，脚本会明确输出 native visibility events 为 false 并模拟事件。lifecycle.mjs 也会合成带 persisted 的事件以覆盖两条清理路径。真实浏览器缓存与扩展跨标签行为另行验收。

## 视觉对照和性能

准备独立保存的旧版用户脚本。2.0.0 工程重构时采用的历史基线提交为 `7b7a46e5bd1297356674340a3e29ed7b4dde1f9d`。若本地 Git 包含该对象，可在项目根目录先执行下列 PowerShell 命令原样导出文件。源码 ZIP 没有 Git 历史，可直接将 CF_SCRIPT 指向已有的 1.14.1 文件。

```powershell
git show --output=../baseline.user.js 7b7a46e5bd1297356674340a3e29ed7b4dde1f9d:cf-deepseek-translator.user.js
```

2.1.0 改变了多个主题的设计。与历史版本比较时，预期存在差异。复核截图稳定性时，请让 CF_SCRIPT 指向单独保存的同版本文件。新增场景会等待 Antigravity 粒子停帧并移除代码光标焦点。

使用相同的浏览器、系统字体、屏幕比例和渲染路径。下例使用 Chrome 软件渲染，默认渲染复核时将 software 改为 default 并使用另一个报告目录。

```powershell
npm run package
$env:CF_BROWSER = 'chrome'
$env:CF_RASTER = 'software'
$env:CF_REPORT = 'test-results/software'
$env:CF_SCRIPT = (Resolve-Path '../baseline.user.js').Path
try {
  npm run test:visual -- --baseline
  if ($LASTEXITCODE) { throw 'Baseline failed' }
} finally {
  Remove-Item Env:CF_SCRIPT
}
npm run test:visual
Remove-Item Env:CF_BROWSER, Env:CF_RASTER, Env:CF_REPORT
```

2.1.0 的 before、after 各保存 25 张 PNG 和 report.json。检查 browser、raster、bytes，再看 diff 中的 pixels 和 maxDelta。任何非零差异都会返回失败，原始报告仍保留。遇到波动先用同一版本重拍，检查字体、过渡时机、几何和计算样式，再判断是否存在产品变化。不要提高容差掩盖问题。性能测量口径和原始数据见[验收记录](VALIDATION.md)。

## 手动回归清单

- [ ] 在隔离的测试配置中分别导入干净 ZIP、安装单脚本、用合成旧数据覆盖升级。确认同一脚本身份，只有一个工具栏，无新增权限。检查设置、历史缓存、草稿、自选音效和两套壁纸。
- [ ] 在题库、比赛、Gym、小组、博客和动态评论检查题号、入口、导航、二级菜单悬停与选中、公式、样例、复制、取消和重试。用模拟服务验证异常响应。
- [ ] 交替切四主题和夜间模式，在窄屏、缩放、减少动效和低配模式下检查原生弹窗、等级色和评测色。导入本地合成图片，测试撤销、保存、容量不足和两个标签页同时编辑。
- [ ] 多次打开 IDE 和设置，输入、配对、缩进、拖动分屏、手动保存和自动保存，刷新恢复。检查 Ctrl/Cmd+S、Ctrl/Cmd+Enter、Ctrl/Cmd+' 和 Esc。模拟自测的取消、编译失败、超时和登录过期。
- [ ] 在本地表单核对提交题号、代码、语言和自测输入，验证已有表单内容、延迟渲染及错误目标。只检查预填，禁止真实提交或报名。
- [ ] 本地模拟评测从等待到终态、重复刷新、自动播放被拒和手动播放。检查试听和停止。验证 BFCache 命中、标签页真正切回、关闭后观察器与键盘监听回到基线。
