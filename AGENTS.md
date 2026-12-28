# 项目协作规则

- 从 `src/main.ts` 和 `src/bootstrap.ts` 查入口。业务在 `src/features`，网站协议在 `src/platform`，生命周期和持久化在 `src/core`。界面通过 `SurfacePort` 注册宿主，主题实现在 `src/themes`。
- 用 Node.js 24 和 `npm ci`。日常运行 `npm run dev`。提交前运行 `npm run check`，包含类型、ESLint、Vitest、打包、产物验证和离线 Playwright。没有可用浏览器时先执行 `npx playwright install chromium`。视觉对照另见 [测试指南](docs/TESTING.md)。
- 仅修改源码和构建输入。根目录的 `cf-deepseek-translator.user.js` 和 `CF-DeepSeek.zip` 用 `npm run package` 同步生成并随代码提交，忽略 `dist/`。版本源为 package.json，锁文件用 npm 更新。
- 保持脚本名称、命名空间、匹配范围、document-start、沙箱、授权、跨域白名单、禁用更新策略、Raw 路径和 ZIP 格式。沿用旧键和作用域。保留 apple 到 liquid 的兼容映射。翻译缓存签名和原始音频摘要有回归测试。
- 禁止将模型输出直接写入 HTML。勿记录密钥、请求头、真实存储、用户草稿或账号数据。仅用合成样本、模拟 GM 和拦截的请求做测试，不向线上提交、报名或调用付费服务。
- 主题切换、预览撤销、宿主移除与页面销毁都应释放相应资源。新模块补反例和退出测试。修改外观时在同一浏览器、字体与渲染条件下对照基线，保留差异记录。
- CI 只读。没有明确授权时不推送、不发布、不更改仓库配置。
