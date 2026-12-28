# 主题开发

## 最小主题

为新主题选择稳定且唯一的 id，保留 classic、antigravity、liquid、legacy 及旧值 apple 的含义。四种主题的版本对应关系见 [Antigravity 说明](ANTIGRAVITY.md)。以下是开发示例。

在 `src/themes/example/index.ts` 声明主题。

```ts
import type { Theme } from '../types';
import styles from './styles.css';
import nightStyles from './night.css';

export const exampleTheme: Theme = {
  id: 'example',
  name: '示例',
  styles,
  nightStyles,
};
```

在 styles.css 写入浅色或通用变量。

```css
html[data-cfds-theme="example"] {
  --cfds-panel: #f4f9ff;
  --cfds-text: #17304c;
  --cfds-btn-radius: 8px;
}
```

在 night.css 只覆盖需要联动的深色变量。

```css
html[data-cfds-theme="example"][data-cfds-night] {
  --cfds-panel: #142135;
  --cfds-text: #edf5ff;
}
```

从 main.ts 导入 exampleTheme，在 `bootstrap(theme)` 之前调用 `theme.register(exampleTheme)`。设置面板从 choices 枚举主题。无需修改 IDE、翻译、提交或评测逻辑。

## 样式与挂载范围

- ThemeManager.early 在 document-start 读配置，在 html 上切换 data-cfds-theme 与 data-cfds-night。经典风格移除 data-cfds-theme，另用 data-cfds-classic 显式启用 2.0.0 的 Antigravity 变量。旧版经典通过 legacy 使用公共规则和变量回退值。注册主题的 styles、公共夜间 CSS、各主题 nightStyles 依次注入。即使未选中，静态样式也可能已存在，务必用主题属性限定选择器。
- `ui/styles/controls.css` 与 `ui/settings/styles.css` 由 shell 注入 closed ShadowRoot。IDE 注入 translation/styles.css 和 ide/styles.css。主题可以复用继承变量，如 --cfds-font、--cfds-text、--cfds-control-border、--cfds-panel、--cfds-toolbar-gap、--cfds-btn-radius、--cfds-dialog-shadow。组件内部选择器只放入对应根。
- 业务组件插入 DOM 后调用 `mount(element, kind)`，撤销时传实际宿主 `unmount(host)`。管理器以宿主登记表面，主题实现接收 `mount(host, element, kind)`。kind 可为 problem、blog、comment、settings、ide、nav。闭合根通过 element.getRootNode() 获取，不能从页面查询 host.shadowRoot。挂载的样式表、监听与观察器必须能按 host 单独释放。
- 原生导航没有 ShadowRoot。参考 Liquid Glass 的 nativeNav，在 ready 后查找目标，并在 reconcile 中针对新增菜单和已移除宿主恢复。保留 Codeforces 的选中、悬停、焦点和层叠关系。夜间修复对动态节点增量处理，protectedSurfaces 可声明已由主题负责的区域。检查题库、博客的二级菜单、等级色、评测结果和公式。
- activate 可能先于 body 创建。ready 在 DOM 就绪时对所有主题调用，非活动主题不可自行铺设背景或注册长期事件。夜间开关触发当前主题 refresh，配置须按当前模式读取。预览通过 preview 切换，persist 仅保存有效 id，restore 恢复存档。
- 有专属设置时实现 `editor(open)`，返回 section、show、save 和 dispose。未选中的面板跳过保存。预览值保留在内存，取消、换主题和异步导入过期时撤销。保存前检查跨页冲突、图片处理状态和写入失败。见 liquid-glass/settings.ts。

## Liquid Glass 的边界

| 文件 | 维护内容 |
|---|---|
| index.ts、page.css、shadow.css | 全站材质、原生导航、闭合根和逐宿主挂载 |
| config.ts、materials.ts | 浅深配置校验、预设和运行时变量 |
| displacement.ts、optics.ts | 共享 129 点折射曲线、圆角法线与 SVG 位移。保留 10 张图的缓存、单图 30 万像素及最多 3 个活动镜头 |
| illumination.ts | 指针位置、逐帧高光和取消 |
| wallpaper.ts、imageProcessor.ts | 本地图片处理、遮罩、裁切、Canvas 与位图释放 |
| settings.ts | 操作草稿、实时预览、冲突检测和保存 |

滚动出视区、减少动态效果、强制色彩、低配设备和缺少 SVG 支持时保留对应降级路径。不要在页面 CSS 中写入本地照片数据或文件名。unmount 断开视区及尺寸观察器，中止光照与镜头，删除辅助样式、属性和背景。deactivate 还需移除页级资源、媒体查询监听和缓存。dispose 处理主题所有剩余资源，重复调用清理应安全。

提交前按[测试指南](TESTING.md)验证连续切换、保存与取消、浅深互换、设置关闭后重开、上传失败、动态移除、标签页恢复，以及四主题的同机截图。
