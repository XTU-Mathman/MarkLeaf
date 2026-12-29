# MarkLeaf（轻阅）

轻量、舒适的 Windows Markdown 阅读器。**默认沉浸阅读，编辑只是辅助。**

## 特性亮点

- **打开即读**：默认纯阅读态，滚动时顶栏自动淡出；无需建库，拖入或双击 `.md` 即可打开。
- **无缝辅助编辑**：按 `E` 或**双击任意段落**，自动定位到对应源码行进入轻量 CodeMirror 6 编辑；按 `Esc` / `Ctrl+E` 回到阅读模式并保持阅读位置。
- **纸感阅读排版**：内置 4 套主题（纸感暖白 / 纯净亮白 / 暖灰夜读 / 深黑护眼），即时调节字体（黑体/宋体/文楷/等宽）、字号、行高与版心宽度；宽表格自动局部突破版心。
- **完整文档生态**：GFM 表格/任务清单、代码高亮与一键复制、KaTeX 数学公式、Mermaid 流程图（懒加载 + 点击放大）、图片灯箱、Frontmatter 信息卡。
- **Windows 原生宿主**：基于 `.NET WPF + WebView2` 的极轻桌面外壳（无边框融顶标题栏、Win11 圆角、单实例多标签、本地图片安全映射、文件外部修改防抖热重载、窗口位置记忆）。

## 下载与运行

前往 [GitHub Releases](https://github.com/XTU-Mathman/MarkLeaf/releases) 下载最新 Windows 便携版（`MarkLeaf-v0.1.0-win-portable.zip`），解压后直接双击 `MarkLeaf.exe` 即可运行。

**运行环境要求：**

- Windows 10 / 11
- [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)（Windows 11 默认内置）
- [.NET 11 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/11.0)

## 项目结构

```text
markleaf/
├── web/        # React 19 + TypeScript + Vite + Tailwind CSS 前端（可独立运行）
└── desktop/    # .NET WPF + WebView2 Windows 原生桌面壳
```

## 开发与构建

```powershell
# 1. 安装并构建前端
cd web
npm install
npm run build

# 2. 构建 Windows 桌面版
cd ..\desktop
dotnet build -c Release
```

## 快捷键

| 快捷键 | 功能 |
| :--- | :--- |
| `Ctrl + O` | 打开文档 |
| `E` / 双击段落 | 进入辅助编辑并定位源码行 |
| `Ctrl + E` / `Esc` | 返回阅读模式 |
| `Ctrl + S` | 保存文档（保留原始 CRLF / LF） |
| `Ctrl + F` | 页内搜索与高亮跳转 |
| `Ctrl + \` | 展开 / 收起悬浮目录 |
| `Ctrl + W` | 关闭当前标签页 |

## 许可证

MIT
