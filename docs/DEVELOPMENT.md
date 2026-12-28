# 本地开发与发包

## 第一次运行

推荐 Node.js 24 与 npm 11，最低 Node.js 22.18。解压源码包进入含 package.json 的目录，或克隆已有仓库。普通用户直接使用根目录安装文件。

```sh
npm ci
npm run package
npm run verify
npm run test:e2e
```

浏览器测试默认先找 Playwright 的 Chromium，再尝试系统 Chrome。缺少浏览器时运行 `npx playwright install chromium`。Linux 可用 `npx playwright install --with-deps chromium` 准备系统依赖。PowerShell 下可设 `$env:CF_BROWSER='chrome'` 固定通道。

## 改一个模块

1. 从[架构图](ARCHITECTURE.md)定位责任。先为需要保持的行为写一个小测试。改站点结构时把最小的合成 HTML 放进 `tests/fixtures/`，保留有意义的父子层级和 class。
2. 运行 `npm run dev`。每次保存依赖图内的 TS、CSS 或音频会重建根脚本与 dist 中的副本。改版本、元数据、资源摘要或构建脚本后重启监听。Ctrl+C 退出。监听模式不生成 ZIP，也不自动更新浏览器中已安装的副本。
3. 本地调试优先用 `npm run test:e2e`。在对应场景的 page 上通过 `page.evaluate` 和测试专用 find 读取闭合根内容。需要手动验证扩展时，使用隔离的测试配置，在篡改猴编辑器替换原脚本、保存并刷新标签页。不要开启两份脚本，不要输出完整 GM 内容、请求头或真实草稿。
4. `npm run typecheck` 检查 src，`npm run lint` 检查源码、脚本和测试，`npm test` 执行 Vitest。可用 `npx prettier --check src/features/ide/templates.ts` 检查改动文件。退出监听后执行 `npm run check` 验证全部功能流程，视觉对照按[测试指南](TESTING.md)另行运行。

## 新增页面功能

优先把网址、表单、响应解析放进 platform，把不需要页面的算法写成纯函数。需要常驻资源时，在功能目录导出接受 Scope 的初始化函数，在 bootstrap 的 initialize 内注册。以下示例展示注册方式，实际功能提供明确的启用条件和 refresh 函数。

```ts
features.mount('example', (life) => {
  window.addEventListener('pageshow', refresh, { signal: life.signal });
  const host = document.createElement('div');
  document.body.append(host);
  life.defer(() => host.remove());
  refresh();
}, shouldEnable);
```

初始化函数只同步注册资源。异步请求传入 signal，在回填前检查宿主仍然连接，异常分支给出安全提示。按需使用 life.observe，普通新增节点尽量复用 core/observer 的分发。不要在每次变更里扫描整页。对每个功能测试重复初始化、节点移除、请求中途退出和重新进入。

## 翻译服务的扩展点

`features/translation/providers/types.ts` 定义 TranslationProvider。当前只注册已有 DeepSeek。在测试中可把替身作为最后一个参数传给 `translateRows`。请求包含 items、key、selected、kind，取消由 AbortSignal 传递，返回值为待校验的 unknown。Provider 负责协议与超时，service 负责分批、重验、缓存与回填，renderer 负责安全输出。未来增加服务时用独立 id，先测试错误、取消、占位符和缓存隔离，再在调用处传入实现。保留 DeepSeek 的旧签名。新增域名或权限需要独立审查，不在本版扩大。

## 构建与版本

- `npm run build` 使用 scripts/build.mjs，目标为 ES2022 单文件 IIFE。元数据来自 src/metadata.txt，版本替换为 package.json 的 version。检查模块图及两个原音频的 SHA-256，拒绝外部依赖与动态加载。
- `npm run package` 先构建，再由 scripts/package.mjs 生成 `CF-DeepSeek.zip`。fflate 固定日期和条目顺序。三个条目沿用原脚本名，包含脚本、scripts/options.json 中的导入选项和空的存储结构。严禁从私人配置导出发行包。
- `npm run verify` 比对脚本头、授权、脚本语法、原音频、空存储和根目录及 dist 的字节。它检查现有文件，不代替构建。生成文件不手改，Git 跟踪根目录的两个安装文件，忽略 dist 和 node_modules。
- 更新版本时用 `npm version --no-git-tag-version patch`，也可指定已决定的版本号，让 npm 同步锁文件。记录 CHANGELOG，运行 `npm run check` 和视觉回归，再审查 Git 差异。旧用户建议备份并覆盖原脚本。更新前后同一份配置应可读。
- CI 在 push 和 pull_request 上安装锁定依赖、检查、重新生成并对照受跟踪成品、运行离线浏览器测试。工作流只有 contents 读取权限，无自动推送或发布步骤。
