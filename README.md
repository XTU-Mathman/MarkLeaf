# MarkLeaf（轻阅）

轻量、舒适的 Windows Markdown 阅读器。**默认沉浸阅读，编辑只是辅助。**

<p align="center">
  <img src="docs/screenshots/reader-paper.png" alt="MarkLeaf 纸感暖白阅读模式与悬浮目录" width="92%" />
</p>

| 暖灰夜读 & 命令面板 (`Ctrl+K`) | 辅助编辑模式 (CodeMirror 6) |
| :---: | :---: |
| ![暖灰夜读与命令面板](docs/screenshots/reader-dusk-palette.png) | ![辅助编辑模式](docs/screenshots/editor-mode.png) |

---

## 特性亮点

- **打开即读**：默认纯阅读态，滚动时顶栏自动淡出；无需建库，拖入或双击 `.md` 即可打开，自动记忆阅读位置。
- **无缝辅助编辑与双向回锚**：按 `E` 或**双击任意段落**，自动定位到对应源码行进入轻量 CodeMirror 6 编辑；按 `Esc` / `Ctrl+E` 返回阅读态时自动精准回锚到光标所在段落；`Ctrl+S` 保存时保留原有换行符（CRLF / LF）。
- **可折叠本地文件夹侧栏**：按 `Ctrl+Shift+E` 展开树形目录浏览整套文档（支持文件名筛选与当前文档高亮），默认收起零干扰。
- **纸感阅读排版**：内置 4 套主题（纸感暖白 / 纯净亮白 / 暖灰夜读 / 深黑护眼），即时调节字体（黑体 / 宋体 / 文楷 / 等宽）、字号、行高与版心宽度；宽表格自动局部突破版心；超过 4 万字的长文档自动由 Web Worker 后台异步解析。
- **命令面板与最近文件**：按 `Ctrl+K` / `Ctrl+P` 一键直达最近打开文档、当前章节、常用命令与主题切换。
- **一键导出干净 PDF**：按 `Ctrl+Shift+P` 调用 WebView2 原生导出，所见即所得，自动隐藏界面控件并保护代码块/图表/表格分页。
- **完整文档生态**：GFM 表格、可直接在阅读态勾选写回的任务清单、GitHub/Obsidian Callouts 提示块（`[!NOTE]` / `[!TIP]` / `[!IMPORTANT]` / `[!WARNING]` / `[!CAUTION]`）、安全过滤（`rehype-sanitize`）、代码高亮与一键复制、KaTeX 数学公式、Mermaid 流程图（懒加载 + 点击放大）、图片灯箱、Frontmatter 信息卡。
- **Windows 原生宿主**：基于 `.NET 8 WPF + WebView2` 的极轻桌面外壳（专属书页轻叶图标、无边框融顶标题栏、Win11 圆角、单实例多标签、免管理员右键菜单与 `.md` 打开方式注册、本地图片安全映射、外部文件修改防抖热重载、静默新版轻提示）。

## 下载与运行

前往 [GitHub Releases](https://github.com/XTU-Mathman/MarkLeaf/releases) 下载对应 Windows x64 压缩包，解压后双击 `MarkLeaf.exe` 即可使用：

| 版本 | 说明 | 运行环境要求 |
| :--- | :--- | :--- |
| **`win-x64-standalone.zip`**（推荐） | 零依赖独立版，开箱即用 | Windows 10 / 11 + WebView2 Runtime（Win11 默认内置） |
| **`win-x64-portable.zip`** | 轻量便携版（体积约 3 MB） | 额外需安装 [.NET 8 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/8.0) |

> 提示：打开后点击右上角 **Aa → Windows 系统集成**，即可一键开启右键「用 MarkLeaf 阅读」或注册 `.md` 打开方式（无需管理员权限）。

## 项目结构

```text
markleaf/
├── web/                  # React 19 + TypeScript + Vite + Tailwind CSS 前端（含 Web Worker 与 Vitest 单测）
├── desktop/              # .NET 8 WPF + WebView2 Windows 原生桌面壳（模块化 Services）
├── packaging/winget/     # Winget 发布清单模板
├── docs/screenshots/     # 界面预览截图
└── .github/workflows/    # GitHub Actions 自动测试、构建与发布工作流
```

## 开发与构建

```powershell
# 1. 安装并构建前端
cd web
npm install
npm run build

# 2. 构建 Windows 桌面版（需要 .NET 8 SDK）
cd ..\desktop
dotnet build -c Release
```

## 快捷键

| 快捷键 | 功能 |
| :--- | :--- |
| `Ctrl + O` | 打开文档 |
| `Ctrl + K` / `Ctrl + P` | 命令面板（最近文件 / 章节 / 主题 / 命令） |
| `Ctrl + Shift + P` | 导出为 PDF |
| `E` / 双击段落 | 进入辅助编辑并定位源码行 |
| `Ctrl + E` / `Esc` | 返回阅读模式 |
| `Ctrl + S` | 保存文档（保留原始 CRLF / LF） |
| `Ctrl + F` | 页内搜索与高亮跳转 |
| `Ctrl + Shift + E` | 展开 / 收起本地文件夹侧栏 |
| `Ctrl + \` | 展开 / 收起悬浮目录 |
| `Ctrl + W` | 关闭当前标签页 |

## 更新日志

查看 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

MIT
