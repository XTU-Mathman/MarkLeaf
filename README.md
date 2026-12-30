# MarkLeaf（轻阅）

[![CI](https://github.com/XTU-Mathman/MarkLeaf/actions/workflows/ci.yml/badge.svg)](https://github.com/XTU-Mathman/MarkLeaf/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/XTU-Mathman/MarkLeaf)](https://github.com/XTU-Mathman/MarkLeaf/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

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
- **无缝辅助编辑与划选荧光笔**：阅读态划选正文即可呼出浮窗一键 `<mark>` 荧光笔高亮写回原文件；按 `E` 或**双击任意段落**定位源码行进入 CodeMirror 6 编辑；按 `Esc` / `Ctrl+E` 返回阅读态自动精准回锚到光标段落；`Ctrl+S` 保存保留原有 CRLF / LF。
- **文件夹侧栏与跨文件全文搜索**：按 `Ctrl+Shift+E` 展开本地文件夹目录树（外部增删文件自动热刷新）；按 `Ctrl+Shift+F` 在整个文件夹内跨文件全文检索，点击结果直达对应文件与源码行。
- **纸感阅读排版与专注模式**：内置 4 套主题（纸感暖白 / 纯净亮白 / 暖灰夜读 / 深黑护眼），支持**专注段落模式（`Alt+F`）**、**中英文光学留白（不改源文件）**、字体/字号/行高/版心微调；超过 4 万字的长文档自动由 Web Worker 后台异步解析。
- **命令面板与最近文件**：按 `Ctrl+K` / `Ctrl+P` 一键直达最近打开文档、当前章节、常用命令与主题切换。
- **一键导出干净 PDF**：按 `Ctrl+Shift+P` 调用 WebView2 原生导出，所见即所得，自动隐藏界面控件并保护代码块/图表/表格分页。
- **完整文档生态**：GFM 表格、可直接在阅读态勾选写回的任务清单、**脚注悬停预览卡片**、GitHub/Obsidian Callouts 提示块、安全过滤（`rehype-sanitize`）、代码高亮与一键复制、KaTeX 数学公式、Mermaid 流程图（懒加载 + 点击放大）、图片灯箱、Frontmatter 信息卡。
- **Windows 原生宿主**：基于 `.NET 8 WPF + WebView2`（专属书页轻叶图标、无边框融顶标题栏与悬停分屏布局、Win11 圆角、单实例多标签、免管理员右键菜单与 `.md` 打开方式注册、本地图片安全映射、文件热重载、静默新版轻提示与本地诊断日志）。

## 下载与运行

前往 [GitHub Releases](https://github.com/XTU-Mathman/MarkLeaf/releases) 选择最适合你的 Windows x64 分发包：

| 版本 | 说明 | 运行环境要求 |
| :--- | :--- | :--- |
| **`win-x64-setup.exe`**（推荐） | 正式安装器，可选右键菜单与 `.md` 关联、支持干净卸载 | Windows 10 / 11 + WebView2 Runtime（Win11 默认内置） |
| **`win-x64-standalone.zip`** | 零依赖免安装独立版，解压双击即用 | Windows 10 / 11 + WebView2 Runtime |
| **`win-x64-portable.zip`** | 极致轻量便携版（约 3 MB） | 额外需安装 [.NET 8 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/8.0) |

> 提示：打开后点击右上角 **Aa → Windows 系统集成**，即可一键开启右键「用 MarkLeaf 阅读」或注册 `.md` 打开方式（无需管理员权限）。

## 项目结构

```text
markleaf/
├── web/                  # React 19 + TypeScript + Vite + Tailwind CSS 前端（含 Web Worker 与 Vitest 单测）
├── desktop/              # .NET 8 WPF + WebView2 Windows 原生桌面壳（模块化 Services）
├── desktop.Tests/        # .NET 8 xUnit 后端服务单元测试
├── packaging/            # Inno Setup 安装器脚本与 Winget 发布清单模板
├── docs/screenshots/     # 界面预览截图
└── .github/workflows/    # GitHub Actions 双重测试、构建与三产物自动发布流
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
| `Ctrl + Shift + F` | 文件夹跨文件全文搜索 |
| `Alt + F` | 开关专注段落模式 |
| `Ctrl + Shift + E` | 展开 / 收起本地文件夹侧栏 |
| `Ctrl + \` | 展开 / 收起悬浮目录 |
| `Ctrl + W` | 关闭当前标签页 |

## 更新日志

查看 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

MIT
