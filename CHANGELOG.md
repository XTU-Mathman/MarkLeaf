# 更新日志

所有显著变更都会记录在此文件中。版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## v0.4.3 — 2026-12-30

### 性能与稳定性修复

- **彻底解决打开长文档卡死/无响应问题**：
  - **渐进分块渲染**：阅读区首屏仅立即挂载前 80 个顶级块，其余内容按 100 块分批在空闲帧后台追加（每个分块独立 `React.memo` 互不重排），并在 PDF 导出、页内搜索、目录跳转与反向行号回锚时按需自动展开；
  - **屏外布局跳过**：为 `.ml-prose > *` 开启 `content-visibility: auto; contain-intrinsic-size: auto 64px`（打印时自动恢复 `visible`），大幅降低长文首次布局与绘制开销；
  - **解析管线瘦身**：Worker 阈值从 4 万字符下调至 1.2 万字符；解析完 `data-line` 与目录后立即剥离全树 `position` 元数据显著减少 Worker 克隆内存；单块超 2.5 万字符代码自动跳过语法高亮防阻塞；超 6 万字符文档跳过 CJK 光学间距 span 注入防止 DOM 节点暴增；重写零拷贝单遍 `computeReadingStats` 与限制前 16KB 的 Frontmatter 扫描；
  - **Mermaid 图表懒加载**：通过 `IntersectionObserver` 仅在图表接近视口时渲染，避免长文档内多张流程图同时并发卡死；
  - **Worker 错误兜底与状态隔离**：Worker 异常不再导致永久卡在解析提示；切换长文档不再闪现上一篇内容；
  - **桌面端异步读文件与崩溃修复**：`readFile` 改用后台线程异步读取并增加 30MB 安全上限；修复多实例启动退出时 `Mutex.ReleaseMutex()` 抛出的未捕获异常。

## v0.4.2 — 2026-12-30

### 修复与改进

- **支持窗口八方向边缘与四角自由拖拽缩放**：
  - 非最大化状态下在 WebView2 外围保留 `4px` 原生 WPF `WindowChrome` 缩放边框（最大化时自动归零实现全屏贴边），并与当前主题底色完全融合；
  - 前端补充 8 个透明边缘/四角热区（避开滚动条与窗口右上角关闭按钮）通过 `windowResize` RPC 触发原生 `WM_NCLBUTTONDOWN`（`HTLEFT`/`HTRIGHT`/`HTTOP`/`HTBOTTOM` 及四角），悬停光标与拖动缩放体验与系统原生窗口一致；
  - 同步 `windowStateChanged` 状态并在标题栏拖拽增加左键按住校验，避免快速点击误触发卡滞。

## v0.4.1 — 2026-12-29

### 性能优化

- **彻底修复阅读区上下滚动掉帧/卡顿问题**：
  - 将阅读进度条从 React 状态解耦为直接 `ref` + GPU `transform: scaleX()`，滚动期间**零顶层组件重渲染**；
  - 稳定传给 `ReaderView` 的全部回调函数并用 `React.memo` 与 refs 隔离，杜绝滚动时重复执行 `toJsxRuntime` 整篇重建与全文搜索高亮扫描；
  - 将滚动位置缓存从 Zustand `tabs` 状态剥离为内存表 + 防抖落盘，滚动停止时同样零全树重渲染；
  - 使用单次 `requestAnimationFrame` 合并滚动逻辑，缓存目录标题节点并仅在目录抽屉展开时节流计算 ScrollSpy，平时滚动零 `getBoundingClientRect()` 强制回流；
  - 去除全宽标题栏与侧栏的高开销 `backdrop-blur-xl` 逐帧重模糊、移除全局 `text-rendering: optimizeLegibility`，并在滚动期间暂停段落 `:hover` 背景重绘。

## v0.4.0 — 2026-12-29

### 新增

- **文件夹跨文件全文搜索（`Ctrl+Shift+F`）与目录树自动监听**：支持在当前本地文件夹内所有 Markdown 文档中快速全文检索，按文件分组展示命中行号与高亮上下文，回车或点击直接打开并精准定位到该行；同时监听目录增删改自动刷新侧栏树。
- **阅读态划选浮窗（荧光笔高亮 / 复制 / 定位编辑）**：划选正文自动呼出极简胶囊，一键为选区包裹或取消标准 `<mark>` 高亮并无损写回原文件（保 CRLF/LF），也可直接定位该段源码行进入编辑。
- **专注段落模式（`Alt+F`）与中英文视觉留白**：专注模式柔和淡化其余段落仅聚焦当前阅读块；中英文视觉留白仅在渲染层添加光学空隙（复制文本零多余空格、绝不改动源文件）。
- **脚注悬停预览卡片**：鼠标悬停在 GFM 脚注角标上就地显示精致预览卡，阅读长文无需跳到文末。
- **自定义标题栏分屏布局菜单**：悬停最大化按钮弹出 4 项多屏 DPI 感知布局（左半屏 / 右半屏 / 舒适居中 / 最大化），兼顾 Win10 与 Win11。
- **Inno Setup 正式安装器（`setup.exe`）**：GitHub Actions 自动构建 `MarkLeaf-v0.4.0-win-x64-setup.exe`（支持桌面快捷方式、右键菜单、`.md` 打开方式注册及干净卸载），并保留 `standalone.zip` 与 `portable.zip`。
- **后端 C# xUnit 单元测试与本地诊断日志**：新增 `desktop.Tests` 覆盖 `FolderScanner`、`FolderSearcher`、`UpdateChecker` 与 `AppLogger` 并接入 CI 发布门禁；未捕获异常自动记录到 `%APPDATA%\MarkLeaf\logs\app.log`（可在设置中一键打开日志目录）。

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
