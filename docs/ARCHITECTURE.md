# 架构与数据流

用户仍只安装一个脚本。开发时从下表定位代码，路径均相对 `src/`。旧版行号、资源摘要、权限和所有注册点见[审计记录](ARCHITECTURE_BEFORE.md)。

## 从 1.14.1 到 2.0.0

| 旧版责任 | 现在的入口 | 边界 |
|---|---|---|
| 脚本立即执行、initialize | main.ts、bootstrap.ts、core/lifecycle.ts | 入口只注册主题和启动，按功能管理资源 |
| 多处 GM 与页面存储 | core/config.ts、storage.ts、records.ts、preferences.ts | 键、类型、存储访问和旧值解释分开 |
| URL、语言、Custom Invocation、评测行、洛谷 | platform/codeforces、platform/luogu | 解析站点协议和响应，独立测试 |
| readRows 到 renderTranslation | features/translation、ui/toolbar | 服务处理数据，工具栏管理请求与挂载位置 |
| 427 行 openIdeMode | features/ide、features/submission | 工作区负责组合，运行器、编辑器、持久化和跨页传递各自独立 |
| createLiquidGlass、nightStyles、settings | themes/manager.ts、各主题目录、themes/night、ui/settings | 主题切换与夜间状态独立。配置面板通过接口提供 |
| 内嵌样式和音效 | 11 份 CSS、assets/sounds、features/verdict | 按作用域注入 CSS，构建时校验并内联原音频 |
| 手工修改根目录发行文件 | scripts、package.json、src/metadata.txt | 单一版本源，可复现构建和快照校验 |

## 依赖与初始化

```mermaid
flowchart TD
  Entry["main.ts"] --> Theme["ThemeManager + 主题注册表"]
  Entry --> Boot["bootstrap.ts"]
  Boot --> UI["ui/toolbar 与 ui/settings"]
  Boot --> F["features 各功能"]
  Boot --> Night["themes/night"]
  UI --> F
  UI --> Theme
  F --> Port["themes/types · SurfacePort"]
  Theme --> Port
  F --> Platform["platform/codeforces 与 platform/luogu"]
  F --> Core["core · storage / lifecycle / records"]
  Platform --> Core
  Theme --> Core
  Night --> Theme
  Core --> GM["GM API 与浏览器存储"]
```

1. esbuild 生成单个 IIFE。document-start 读取外观和夜间配置，根节点尚未出现时短暂观察 document。根节点可用后先写属性、材质和样式，提前应用首屏配色。
2. DOMContentLoaded 或已经就绪时，按序挂载菜单、内置音效、评测、提交与自测表单、外观、汉化和阅读工具。同步初始化异常只记录静态模块名，已注册清理动作会执行。异步请求的取消与错误由发起者处理。
3. `observePage` 对新增子树去重，跳过脚本生成的节点，分发汉化和阅读扫描。移除节点后检查设置、工具栏、IDE 和主题宿主是否仍连接。夜间属性修复、短期表单等待、评测监听、光学视区及尺寸变化各有不同观察范围和结束时机。
4. `Features.mount(id, init, enabled)` 按 id 防重，可用 stop 独立销毁。每个 Scope 先中止 signal，再逆序调用清理函数。事件优先传 signal，定时器、观察器、帧回调、DOM 和控制器显式回收。关闭 IDE 时保存草稿，取消运行、语言加载和从 IDE 发起的翻译，释放拖动、键盘、宿主及主题资源。
5. 页面从后台或历史恢复时重读外观，设置仍在预览时保留主题草稿。pagehide 的 persisted 为真时保留实例，否则逆序释放。多标签页通过原有存储按需重读，不提供跨标签事务。

## 两条业务流程

```mermaid
flowchart LR
  A["题面 / 博文 / 评论"] --> B["extractor + tokenizer"]
  B --> C["Row / symbols / 固定标题"]
  C --> D["packetizer"]
  D --> E{"旧缓存命中且有效"}
  E -->|否| P["DeepSeek Provider"]
  P --> V{"validator"}
  V -->|失败| X["错误提示或重试"]
  V -->|通过| K["按批写缓存"]
  E -->|是| R["回填 row.parts"]
  K --> R
  R --> S["复核原文并安全渲染"]
```

提取时保留样例和媒体，公式、行内代码等以编号占位。保留固定标题的原始行号，优先按句切段，单批按 24 项与序列化长度 8000 分组。模型返回值按 unknown 处理，逐段检查自有键、非空字符串及占位符多重集。以文本和经过筛选的原始节点恢复公式与图片，避免把模型文本解释为 HTML。服务沿用原有问题类型、模型和术语标记构造签名。请求凭据不参与缓存签名。

IDE 从题目路径恢复草稿，合并内置模板、站点语言及样例。workspace 构建闭合 Shadow DOM，editor、splitter、shortcuts 绑定交互。runner 调用平台自测并比较输出，界面按标签记录结果。submission 写入短期快照，目标页核对题目、目标类型和时间后预填，清除时再次核对快照。最终提交始终由用户确认。verdict 观察实际表单和结果行，匹配终态才播放，按标签页去重。

## 存储兼容

表中所有键都省略 `cfds.` 前缀。沿用原作用域和序列化结构，无批量迁移步骤。类型边界在 `core/storage.ts`，各领域读取器负责检查外部值。可选缓存写入失败依然可用本次结果。草稿的读改写使用会抛错的 read，读取异常时停止写入，避免用空对象覆盖历史。

| 位置 | 键 | 约定 |
|---|---|---|
| GM | key、model、translationStyle | 保留旧模型，emphasized 映射加粗与边框，original 关闭两者 |
| GM | cache.v1 | 原 JSON 签名，64 批且序列化不超过 350000 字符，无时间过期；命中仍需校验 |
| GM | luogu.v1 | 256 条，缺题 12 小时，无中文 24 小时，有中文 7 天 |
| GM | nightMode、uiTheme | 独立保存。apple 按 liquid 读取，未知主题回退 classic |
| GM | glass.light.v1、glass.dark.v1 | 分别存浅深配置，照片和裁切参数同档保存 |
| GM | ide.draft.v1、ide.lang.v1、ide.langs.v1、ide.fontSize.v1 | 按题保存最近 100 份，语言列表有效 24 小时 |
| GM | ide.transfer.v1 | 提交或自测快照，有效 15 分钟 |
| GM | verdictSounds、verdictSoundDefaults | 用户选择和原默认音效 |
| sessionStorage | recentProblem、pendingVerdict.v1、lastVerdictSound | 最近题目 1 小时，评测初始匹配 3 分钟，已锁定 ID 后 24 小时，记录末次播放 |
| localStorage | 无 | 仅封装访问方法，沿用原有 GM 和会话范围 |

## 主题与构建边界

ThemeManager 按注册顺序给出设置项。预览切换时卸载旧表面，停用旧主题，再激活目标并重挂仍连接的宿主。保存写入选择，取消恢复已保存值。夜间修复跳过主题声明的受保护区域、等级色和评测语义色。页面 CSS、闭合根样式及 Liquid Glass 的材质和光学机制见[主题指南](THEME_DEVELOPMENT.md)。

构建入口禁止运行时外部依赖、动态导入及模块环。CSS 按文本内联，音频以原 MIME 和原始字节编码。脚本和 ZIP 写到根目录与 dist，产物都可单独分发。详见[开发流程](DEVELOPMENT.md)和[本地验证](VALIDATION.md)。
