# 更新日志

所有显著变更都会记录在此文件中。版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## v0.3.0 — 2026-12-29

### 新增

- **可折叠本地文件夹侧栏（`Ctrl+Shift+E`）**：默认收起零干扰，支持打开本地文件夹或自动加载当前文档所在目录，提供目录树展开/折叠、文件名实时筛选、刷新与当前文档高亮；展开时正文自动让出 `296px` 不遮挡内容。
- **GitHub / Obsidian Callouts 提示块**：原生渲染 `> [!NOTE]`、`[!TIP]`、`[!IMPORTANT]`、`[!WARNING]`、`[!CAUTION]`（支持自定义标题），4 套主题专属配色。
- **「编辑 → 阅读」反向行号精准回锚**：按 `Esc` / `Ctrl+E` 或点击「返回阅读」时，按编辑器当前光标所在行回锚至阅读区对应段落并伴随轻柔聚焦提示。
- **阅读态直接勾选任务清单**：点击 `- [ ]` / `- [x]` 复选框直接精准写回原 `.md` 文件对应行，严格保留其余内容与原始 CRLF/LF 换行符。
- **大文档 Web Worker 异步解析**：超过 40,000 字符的长文档自动交由后台 Worker 线程编译，释放主线程滚动与交互流畅度。
- **静默版本更新检查**：桌面版启动后在后台低优先级检查 GitHub Releases，若有新版仅在顶栏显示极轻胶囊提示，绝不弹窗打扰。
- **自动化测试与 Winget 模板**：引入 Vitest 核心单元测试并接入 GitHub Actions 发布门禁；提供 `packaging/winget/` 清单模板。

### 工程重构

- 将近 600 行的 `MainWindow.xaml.cs` 拆分为 `WindowStateStore`、`FileWatcherService`、`FolderScanner` 与 `UpdateChecker` 四个独立服务，并统一 RPC 响应的 camelCase JSON 序列化规范。

## v0.2.0 — 2026-12-29

### 新增

- **专属品牌图标**：设计了暖木纸页 + 鼠尾草绿轻叶 SVG Logo，并打包 16–256px 多分辨率 Windows `.ico` 应用与任务栏图标。
- **命令面板与最近文件（`Ctrl+K` / `Ctrl+P`）**：支持快速检索最近打开文档、当前文档章节、常用操作与主题切换，完整键盘导航（`↑↓ / Enter / Esc`）。
- **一键导出干净 PDF（`Ctrl+Shift+P`）**：桌面版基于 WebView2 原生 `PrintToPdfAsync`，配合精调 `@media print` 样式输出无顶栏、保留背景与分页保护的 PDF 文档。
- **Windows 系统集成（免管理员权限）**：在设置浮窗内提供「右键“用 MarkLeaf 阅读”」与「注册 `.md` 打开方式」开关，写入 `HKCU\Software\Classes` 并即时通知资源管理器刷新。
- **GitHub Actions 自动构建与发布**：新增 `.github/workflows/release.yml`，推送 `v*` tag 自动云端编译并上传 **Standalone 零依赖独立版** 与 **Portable 轻量便携版** 两个 Windows x64 压缩包。
- **文档与门面**：新增高清应用截图展示与本更新日志。

### 改进

- **降低运行门槛**：桌面宿主目标框架从 `.NET 11` 切换至长期支持版本 **`.NET 8.0` LTS**，并提供免安装运行时的独立版发布包。
- **品牌视觉统一**：左上角品牌位替换为内联矢量 Logo，同步添加 SVG favicon。

## v0.1.0 — 2026-12-29

### 首个公开初版

- 默认纯阅读态，双击任意段落或按 `E` 精准定位到源码行进入轻量 CodeMirror 6 辅助编辑；`Ctrl+S` 保留原始换行符（CRLF / LF）。
- 内置 4 套纸感主题（纸感暖白 / 纯净亮白 / 暖灰夜读 / 深黑护眼）与即时字体/字号/行高/版心宽度调节。
- 完整支持 GFM 表格（宽表局部突破版心）、任务列表、代码高亮与一键复制、Frontmatter 信息卡、KaTeX 数学公式、Mermaid 流程图懒加载及图片灯箱。
- 悬浮目录抽屉（ScrollSpy 实时高亮）、页内搜索高亮导航（`Ctrl+F`）、滚动位置记忆与单实例多标签。
- 基于 WPF + WebView2 的轻量 Windows 原生宿主，支持无边框融顶标题栏、Win11 圆角、本地图片安全映射及外部文件修改防抖热重载。
