import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { desktopBridge } from './core/bridge'
import { toggleHighlightAroundLine, toggleTaskAtLine } from './core/markdownUtils'
import { useCompiledMarkdown } from './core/useCompiledMarkdown'
import { THEME_META, FONT_OPTIONS, WIDTH_OPTIONS, useAppStore } from './stores/appStore'
import { TitleBar } from './components/TitleBar'
import { ReaderView } from './components/ReaderView'
import { EditorView } from './components/EditorView'
import { TocDrawer } from './components/TocDrawer'
import { FolderDrawer } from './components/FolderDrawer'
import { FolderSearchModal } from './components/FolderSearchModal'
import { SearchBar } from './components/SearchBar'
import { SettingsPopover } from './components/SettingsPopover'
import { CommandPalette } from './components/CommandPalette'
import { Lightbox, type LightboxContent } from './components/Lightbox'
import type { RecentFile, ResizeEdge, ThemeId, UpdateCheckResult } from './types'

const RESIZE_HANDLES: Array<{ edge: ResizeEdge; className: string }> = [
  { edge: 'top', className: 'top-0 left-[8px] right-[8px] h-[4px] cursor-ns-resize' },
  { edge: 'bottom', className: 'bottom-0 left-[8px] right-[8px] h-[4px] cursor-ns-resize' },
  { edge: 'left', className: 'left-0 top-[8px] bottom-[8px] w-[4px] cursor-ew-resize' },
  { edge: 'right', className: 'right-0 top-[8px] bottom-[8px] w-[3px] cursor-ew-resize' },
  { edge: 'top-left', className: 'top-0 left-0 h-[8px] w-[8px] cursor-nwse-resize' },
  { edge: 'top-right', className: 'top-0 right-0 h-[8px] w-[8px] cursor-nesw-resize' },
  { edge: 'bottom-left', className: 'bottom-0 left-0 h-[8px] w-[8px] cursor-nesw-resize' },
  { edge: 'bottom-right', className: 'bottom-0 right-0 h-[8px] w-[8px] cursor-nwse-resize' },
]

function isSupportedMarkdownFile(name: string): boolean {
  return /\.(md|markdown|mdown|mkd|txt)$/i.test(name)
}

export default function App() {
  const tabs = useAppStore((s) => s.tabs)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const settings = useAppStore((s) => s.settings)
  const leftPanel = useAppStore((s) => s.leftPanel)
  const searchOpen = useAppStore((s) => s.searchOpen)
  const settingsOpen = useAppStore((s) => s.settingsOpen)
  const folderRootPath = useAppStore((s) => s.folderRootPath)
  const folderRootName = useAppStore((s) => s.folderRootName)
  const folderTree = useAppStore((s) => s.folderTree)
  const folderTruncated = useAppStore((s) => s.folderTruncated)
  const toast = useAppStore((s) => s.toast)

  const openDocument = useAppStore((s) => s.openDocument)
  const closeTab = useAppStore((s) => s.closeTab)
  const updateContent = useAppStore((s) => s.updateContent)
  const markSaved = useAppStore((s) => s.markSaved)
  const applyExternalChange = useAppStore((s) => s.applyExternalChange)
  const setMode = useAppStore((s) => s.setMode)
  const setLeftPanel = useAppStore((s) => s.setLeftPanel)
  const toggleLeftPanel = useAppStore((s) => s.toggleLeftPanel)
  const setFolderScan = useAppStore((s) => s.setFolderScan)
  const setSearchOpen = useAppStore((s) => s.setSearchOpen)
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const showToast = useAppStore((s) => s.showToast)

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId],
  )

  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const progressBarRef = useRef<HTMLDivElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const editorCursorLineRef = useRef<number>(1)

  const [isQuiet, setIsQuiet] = useState(false)
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchMatchCount, setSearchMatchCount] = useState(0)
  const [searchActiveIndex, setSearchActiveIndex] = useState(0)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [folderSearchOpen, setFolderSearchOpen] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [lightbox, setLightbox] = useState<LightboxContent | null>(null)
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null)
  const [isMaximized, setIsMaximized] = useState(false)

  // Support lightweight URL preview params in browser screenshot mode
  useEffect(() => {
    if (desktopBridge) return
    const params = new URLSearchParams(window.location.search)
    const themeParam = params.get('theme') as ThemeId | null
    if (themeParam && themeParam in THEME_META) {
      updateSettings({ theme: themeParam })
    }
    if (params.get('toc') === '1') setLeftPanel('toc')
    if (params.get('palette') === '1') setPaletteOpen(true)
    if (params.get('focus') === '1') updateSettings({ focusMode: true })
    if (params.get('mode') === 'edit') setMode(activeTab.id, 'edit', 18)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Quiet background update check on desktop host (3s after launch, never pops dialogs)
  useEffect(() => {
    if (!desktopBridge) return
    const timer = window.setTimeout(() => {
      void desktopBridge
        ?.checkForUpdate()
        .then((res) => {
          if (res?.hasUpdate) setUpdateInfo(res)
        })
        .catch(() => {
          // ignore quietly
        })
    }, 3000)
    return () => window.clearTimeout(timer)
  }, [])

  // Compile active markdown (small docs sync; large docs off-main-thread via Web Worker)
  const { compiled, isCompiling } = useCompiledMarkdown(activeTab.content, {
    cjkSpacing: settings.cjkSpacing,
  })

  // Apply theme & typography CSS variables on root
  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-theme', settings.theme)
    root.style.setProperty('--ml-read-font', FONT_OPTIONS[settings.font].css)
    root.style.setProperty('--ml-read-size', `${settings.fontSize}px`)
    root.style.setProperty('--ml-read-line-height', String(settings.lineHeight))
    root.style.setProperty('--ml-read-width', WIDTH_OPTIONS[settings.width].css)

    const meta = THEME_META[settings.theme]
    if (desktopBridge) {
      void desktopBridge.setTitleBarTheme(meta.isDark, meta.bg)
    }
  }, [settings])

  // Subscribe to desktop file/folder/open events
  useEffect(() => {
    if (!desktopBridge) return
    const offChange = desktopBridge.onFileChanged(({ path, content }) => {
      applyExternalChange(path, content)
    })
    const offFolder = desktopBridge.onFolderChanged((scan) => {
      setFolderScan(scan)
    })
    const offOpen = desktopBridge.onOpenFiles((files) => {
      for (const f of files) {
        openDocument({ path: f.path, name: f.name, content: f.content })
      }
    })
    const offWindowState = desktopBridge.onWindowStateChanged(({ isMaximized: nextMax }) => {
      setIsMaximized(Boolean(nextMax))
    })
    return () => {
      offChange()
      offFolder()
      offOpen()
      offWindowState()
    }
  }, [applyExternalChange, openDocument, setFolderScan])

  // Watch active local file for hot reload
  useEffect(() => {
    if (!desktopBridge || !activeTab.path) return
    void desktopBridge.watchFile(activeTab.path)
    return () => {
      if (activeTab.path) {
        void desktopBridge?.unwatchFile(activeTab.path)
      }
    }
  }, [activeTab.path])

  // Auto-watch opened folder so sidebar refreshes on external file add/remove/rename
  useEffect(() => {
    if (!desktopBridge || !folderRootPath) return
    void desktopBridge.watchFolder(folderRootPath)
    return () => {
      void desktopBridge?.unwatchFolder()
    }
  }, [folderRootPath])

  const handleOpenFile = useCallback(async () => {
    if (desktopBridge) {
      const res = await desktopBridge.openFileDialog()
      if (res) {
        openDocument({ path: res.path, name: res.name, content: res.content })
      }
      return
    }
    fileInputRef.current?.click()
  }, [openDocument])

  const handleOpenFolder = useCallback(async () => {
    if (!desktopBridge) {
      showToast('本地文件夹树浏览需在桌面版中使用', 'info')
      return
    }
    const scan = await desktopBridge.openFolderDialog()
    if (scan) {
      setFolderScan(scan)
      setLeftPanel('folder')
    }
  }, [setFolderScan, setLeftPanel, showToast])

  const handleBrowseCurrentDir = useCallback(async () => {
    if (!desktopBridge || !activeTab.path) return
    const scan = await desktopBridge.listFolder(activeTab.path)
    if (scan) {
      setFolderScan(scan)
      setLeftPanel('folder')
    }
  }, [activeTab.path, setFolderScan, setLeftPanel])

  const handleRefreshFolder = useCallback(async () => {
    if (!desktopBridge || !folderRootPath) return
    const scan = await desktopBridge.listFolder(folderRootPath)
    if (scan) {
      setFolderScan(scan)
      showToast('已刷新文件夹目录', 'info')
    }
  }, [folderRootPath, setFolderScan, showToast])

  const handleToggleFolderPanel = useCallback(async () => {
    if (leftPanel === 'folder') {
      setLeftPanel('none')
      return
    }
    setLeftPanel('folder')
    if (desktopBridge && !folderRootPath && activeTab.path) {
      const scan = await desktopBridge.listFolder(activeTab.path)
      if (scan) setFolderScan(scan)
    }
  }, [activeTab.path, folderRootPath, leftPanel, setFolderScan, setLeftPanel])

  const handleOpenFolderSearch = useCallback(async () => {
    if (desktopBridge && !folderRootPath && activeTab.path) {
      const scan = await desktopBridge.listFolder(activeTab.path)
      if (scan) setFolderScan(scan)
    }
    setFolderSearchOpen(true)
  }, [activeTab.path, folderRootPath, setFolderScan])

  const handleOpenLocalPath = useCallback(
    async (filePath: string, targetLine: number | null = null) => {
      if (!desktopBridge) return
      try {
        const res = await desktopBridge.readFile(filePath)
        if (res) {
          openDocument({ path: res.path, name: res.name, content: res.content, targetLine })
        } else {
          showToast('无法读取该文件', 'warn')
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : '读取文件失败', 'warn')
      }
    },
    [openDocument, showToast],
  )

  const handleOpenRecent = useCallback(
    async (file: RecentFile) => {
      if (!desktopBridge) {
        showToast('最近文件直开需在桌面版中使用', 'info')
        return
      }
      const res = await desktopBridge.readFile(file.path)
      if (res) {
        openDocument({ path: res.path, name: res.name, content: res.content })
      } else {
        showToast(`文件不存在或无法读取：${file.title}`, 'warn')
      }
    },
    [openDocument, showToast],
  )

  const handleExportPdf = useCallback(async () => {
    const current = useAppStore.getState().tabs.find((t) => t.id === activeTabId)
    if (!current) return

    if (current.mode === 'edit') {
      setMode(current.id, 'read')
    }
    window.dispatchEvent(new CustomEvent('markleaf:flush-all'))
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )

    if (desktopBridge) {
      const res = await desktopBridge.exportPdf(current.title)
      if (res?.ok) {
        showToast('PDF 已导出', 'success')
      } else if (res) {
        showToast('PDF 导出失败', 'warn')
      }
      return
    }

    window.print()
  }, [activeTabId, setMode, showToast])

  const handleSave = useCallback(async () => {
    const current = useAppStore.getState().tabs.find((t) => t.id === activeTabId)
    if (!current) return

    const normalized =
      current.eol === '\r\n'
        ? current.content.replace(/\r?\n/g, '\r\n')
        : current.content.replace(/\r\n/g, '\n')

    if (desktopBridge) {
      if (current.path) {
        const ok = await desktopBridge.saveFile(current.path, normalized)
        if (ok) {
          markSaved(current.id, current.content)
          showToast('已保存', 'success')
        }
      } else {
        const saved = await desktopBridge.saveFileAs(`${current.title}.md`, normalized)
        if (saved) {
          markSaved(current.id, current.content, saved.path, saved.name)
          showToast(`已保存至 ${saved.name}`, 'success')
        }
      }
      return
    }

    if (current.webHandle && 'createWritable' in current.webHandle) {
      try {
        const writable = await current.webHandle.createWritable()
        await writable.write(normalized)
        await writable.close()
        markSaved(current.id, current.content)
        showToast('已保存', 'success')
        return
      } catch {
        // fall through to download
      }
    }
    const blob = new Blob([normalized], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${current.title}.md`
    a.click()
    URL.revokeObjectURL(url)
    markSaved(current.id, current.content)
    showToast('已导出保存为本地文件', 'success')
  }, [activeTabId, markSaved, showToast])

  const handleToggleTask = useCallback(
    async (line: number, checked: boolean) => {
      const current = useAppStore.getState().tabs.find((t) => t.id === activeTabId)
      if (!current) return
      const next = toggleTaskAtLine(current.content, line, checked)
      if (next === null || next === current.content) return

      updateContent(current.id, next)
      if (desktopBridge && current.path && current.content === current.savedContent) {
        const ok = await desktopBridge.saveFile(current.path, next)
        if (ok) markSaved(current.id, next)
      }
    },
    [activeTabId, markSaved, updateContent],
  )

  const handleToggleHighlight = useCallback(
    async (line: number, selectedText: string) => {
      const current = useAppStore.getState().tabs.find((t) => t.id === activeTabId)
      if (!current) return
      const res = toggleHighlightAroundLine(current.content, line, selectedText)
      if (!res) {
        showToast('跨格式/复杂语法选区暂不支持直接高亮，可双击进入编辑', 'info')
        return
      }

      updateContent(current.id, res.content)
      if (desktopBridge && current.path && current.content === current.savedContent) {
        const ok = await desktopBridge.saveFile(current.path, res.content)
        if (ok) markSaved(current.id, res.content)
      }
      showToast(res.action === 'added' ? '已添加荧光笔高亮' : '已取消高亮', 'success')
    },
    [activeTabId, markSaved, showToast, updateContent],
  )

  const handleCloseTab = useCallback(
    (id: string) => {
      const target = useAppStore.getState().tabs.find((t) => t.id === id)
      if (!target) return
      const isDirty = target.content !== target.savedContent
      if (isDirty) {
        const ok = window.confirm(`「${target.title}」还有未保存的修改，确定关闭吗？`)
        if (!ok) return
      }
      closeTab(id)
    },
    [closeTab],
  )

  const handleToggleMode = useCallback(() => {
    if (activeTab.mode === 'read') {
      const container = scrollContainerRef.current
      let targetLine: number | null = null
      if (container) {
        const top = container.getBoundingClientRect().top + 96
        const blocks = container.querySelectorAll<HTMLElement>('[data-line]')
        for (const block of blocks) {
          if (block.getBoundingClientRect().bottom >= top) {
            const parsed = Number(block.dataset.line)
            if (Number.isFinite(parsed)) {
              targetLine = parsed
              break
            }
          }
        }
      }
      setMode(activeTab.id, 'edit', targetLine)
    } else {
      setMode(activeTab.id, 'read', editorCursorLineRef.current)
    }
  }, [activeTab.id, activeTab.mode, setMode])

  const handleJumpHeading = useCallback(
    (id: string) => {
      if (activeTab.mode !== 'read') {
        setMode(activeTab.id, 'read')
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent('markleaf:flush-all'))
          window.requestAnimationFrame(() => {
            document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          })
        }, 60)
        return
      }
      const el = document.getElementById(id)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else {
        window.dispatchEvent(new CustomEvent('markleaf:flush-all'))
        window.requestAnimationFrame(() => {
          document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        })
      }
    },
    [activeTab.id, activeTab.mode, setMode],
  )

  const handleSearchMatchesChange = useCallback((count: number) => {
    setSearchMatchCount(count)
    setSearchActiveIndex((prev) => (count === 0 ? 0 : Math.min(prev, count - 1)))
  }, [])

  const handleDoubleClickEdit = useCallback(
    (line: number | null) => {
      setMode(activeTabId, 'edit', line)
    },
    [activeTabId, setMode],
  )

  const handleOpenRelativeMd = useCallback(
    async (relativeHref: string) => {
      if (!desktopBridge || !activeTab.path) {
        showToast('本地相对链接需在桌面版中打开', 'info')
        return
      }
      const cleanHref = relativeHref.split('#')[0]
      const sep = activeTab.path.includes('\\') ? '\\' : '/'
      const baseDir = activeTab.path.slice(0, activeTab.path.lastIndexOf(sep))
      const combined = `${baseDir}${sep}${cleanHref.replace(/\//g, sep)}`
      const file = await desktopBridge.readFile(combined)
      if (file) {
        openDocument({ path: file.path, name: file.name, content: file.content })
      } else {
        showToast(`未找到文件：${cleanHref}`, 'warn')
      }
    },
    [activeTab.path, openDocument, showToast],
  )

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.closest('.cm-editor') != null

      const key = e.key.toLowerCase()

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && key === 'p') {
        e.preventDefault()
        void handleExportPdf()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && key === 'f') {
        e.preventDefault()
        void handleOpenFolderSearch()
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && key === 'e') {
        e.preventDefault()
        void handleToggleFolderPanel()
        return
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && key === 'f') {
        e.preventDefault()
        const next = !useAppStore.getState().settings.focusMode
        updateSettings({ focusMode: next })
        showToast(next ? '已开启专注段落模式' : '已关闭专注段落模式', 'info')
        return
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (key === 'k' || key === 'p')) {
        e.preventDefault()
        setPaletteOpen((open) => !open)
        return
      }
      if ((e.ctrlKey || e.metaKey) && key === 'o') {
        e.preventDefault()
        void handleOpenFile()
        return
      }
      if ((e.ctrlKey || e.metaKey) && key === 's') {
        e.preventDefault()
        void handleSave()
        return
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && key === 'f') {
        e.preventDefault()
        setSearchOpen(true)
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault()
        toggleLeftPanel('toc')
        return
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && key === 'e') {
        e.preventDefault()
        handleToggleMode()
        return
      }
      if ((e.ctrlKey || e.metaKey) && key === 'w') {
        e.preventDefault()
        handleCloseTab(activeTabId)
        return
      }
      if (!inInput && !e.ctrlKey && !e.metaKey && !e.altKey && key === 'e') {
        e.preventDefault()
        handleToggleMode()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    activeTabId,
    handleCloseTab,
    handleExportPdf,
    handleOpenFile,
    handleOpenFolderSearch,
    handleSave,
    handleToggleFolderPanel,
    handleToggleMode,
    setSearchOpen,
    showToast,
    toggleLeftPanel,
    updateSettings,
  ])

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragOver(false)
    const files = Array.from(e.dataTransfer.files)
    for (const file of files) {
      if (!isSupportedMarkdownFile(file.name)) continue
      const content = await file.text()
      const filePath = (file as File & { path?: string }).path ?? null
      openDocument({ path: filePath, name: file.name, content })
    }
  }

  const handleBrowserFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    for (const file of files) {
      const content = await file.text()
      openDocument({ path: null, name: file.name, content })
    }
    e.target.value = ''
  }

  const leftPanelOpen = activeTab.mode === 'read' && leftPanel !== 'none'

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{ background: 'var(--ml-bg)' }}
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false)
      }}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain"
        multiple
        className="hidden"
        onChange={handleBrowserFileChange}
      />

      {activeTab.mode === 'read' && (
        <div
          ref={progressBarRef}
          data-no-print
          className="pointer-events-none fixed left-0 top-[43px] z-50 h-[2px] w-full"
          style={{
            background: 'var(--ml-accent)',
            transformOrigin: 'left center',
            transform: 'scaleX(0)',
            opacity: 0,
            willChange: 'transform',
          }}
        />
      )}

      <TitleBar
        isQuiet={isQuiet}
        hasToc={compiled.toc.length > 0}
        updateInfo={updateInfo}
        onOpenFile={() => void handleOpenFile()}
        onToggleFolderPanel={() => void handleToggleFolderPanel()}
        onCloseTab={handleCloseTab}
        onToggleMode={handleToggleMode}
        onOpenPalette={() => setPaletteOpen(true)}
        onExportPdf={() => void handleExportPdf()}
      />

      <TocDrawer
        open={leftPanel === 'toc' && activeTab.mode === 'read'}
        items={compiled.toc}
        activeId={activeHeadingId}
        onClose={() => setLeftPanel('none')}
        onSelect={handleJumpHeading}
      />

      <FolderDrawer
        open={leftPanel === 'folder' && activeTab.mode === 'read'}
        rootName={folderRootName}
        rootPath={folderRootPath}
        tree={folderTree}
        truncated={folderTruncated}
        activeFilePath={activeTab.path}
        onPickFolder={() => void handleOpenFolder()}
        onBrowseCurrentDir={() => void handleBrowseCurrentDir()}
        onRefresh={() => void handleRefreshFolder()}
        onSelectFile={(p) => void handleOpenLocalPath(p)}
        onClose={() => setLeftPanel('none')}
      />

      <FolderSearchModal
        open={folderSearchOpen}
        rootPath={folderRootPath}
        rootName={folderRootName}
        onPickFolder={() => void handleOpenFolder()}
        onSelectMatch={(filePath, line) => void handleOpenLocalPath(filePath, line)}
        onClose={() => setFolderSearchOpen(false)}
      />

      <SearchBar
        open={searchOpen && activeTab.mode === 'read'}
        query={searchQuery}
        matchCount={searchMatchCount}
        activeIndex={searchActiveIndex}
        onChange={(q) => {
          setSearchQuery(q)
          setSearchActiveIndex(0)
        }}
        onPrev={() =>
          setSearchActiveIndex((i) =>
            searchMatchCount > 0 ? (i - 1 + searchMatchCount) % searchMatchCount : 0,
          )
        }
        onNext={() =>
          setSearchActiveIndex((i) => (searchMatchCount > 0 ? (i + 1) % searchMatchCount : 0))
        }
        onClose={() => {
          setSearchOpen(false)
          setSearchQuery('')
        }}
      />

      <SettingsPopover open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <CommandPalette
        open={paletteOpen}
        toc={compiled.toc}
        isEditing={activeTab.mode === 'edit'}
        onClose={() => setPaletteOpen(false)}
        onOpenFile={() => void handleOpenFile()}
        onOpenFolder={() => void handleOpenFolder()}
        onOpenFolderSearch={() => void handleOpenFolderSearch()}
        onOpenRecent={(file) => void handleOpenRecent(file)}
        onToggleMode={handleToggleMode}
        onExportPdf={() => void handleExportPdf()}
        onJumpHeading={handleJumpHeading}
      />

      <main className="h-full w-full">
        {activeTab.mode === 'read' ? (
          <ReaderView
            tab={activeTab}
            hast={compiled.hast}
            toc={compiled.toc}
            footnotes={compiled.footnotes}
            leftPanelOpen={leftPanelOpen}
            tocOpen={leftPanel === 'toc'}
            isCompiling={isCompiling}
            frontmatter={compiled.frontmatter}
            readingMinutes={compiled.readingMinutes}
            charCount={compiled.charCount}
            searchQuery={searchQuery}
            searchActiveIndex={searchActiveIndex}
            onSearchMatchesChange={handleSearchMatchesChange}
            onActiveHeadingChange={setActiveHeadingId}
            onQuietChange={setIsQuiet}
            onDoubleClickEdit={handleDoubleClickEdit}
            onToggleTask={handleToggleTask}
            onToggleHighlight={handleToggleHighlight}
            onOpenRelativeMd={handleOpenRelativeMd}
            onZoom={setLightbox}
            scrollContainerRef={scrollContainerRef}
            progressBarRef={progressBarRef}
          />
        ) : (
          <EditorView
            tab={activeTab}
            onChange={(content) => updateContent(activeTab.id, content)}
            onCursorLineChange={(line) => {
              editorCursorLineRef.current = line
            }}
            onSave={() => void handleSave()}
            onExitToRead={(cursorLine) => setMode(activeTab.id, 'read', cursorLine)}
          />
        )}
      </main>

      {dragOver && (
        <div
          data-no-print
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm"
          style={{
            background: 'color-mix(in srgb, var(--ml-bg) 78%, transparent)',
            border: '2px dashed var(--ml-accent)',
          }}
        >
          <div
            className="rounded-2xl border px-8 py-5 text-base font-medium shadow-lg"
            style={{
              background: 'var(--ml-bg-elevated)',
              borderColor: 'var(--ml-border)',
              color: 'var(--ml-text-heading)',
            }}
          >
            松开以打开 Markdown 文档
          </div>
        </div>
      )}

      {toast && (
        <div
          data-no-print
          className="ml-animate-in pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border px-4 py-1.5 text-xs font-medium shadow-lg backdrop-blur-xl"
          style={{
            background: 'var(--ml-bg-surface)',
            borderColor:
              toast.tone === 'warn' ? 'var(--ml-accent)' : 'var(--ml-border-strong)',
            color: toast.tone === 'warn' ? 'var(--ml-accent)' : 'var(--ml-text-heading)',
            boxShadow: 'var(--ml-shadow)',
          }}
        >
          {toast.message}
        </div>
      )}

      <Lightbox content={lightbox} onClose={() => setLightbox(null)} />

      {desktopBridge &&
        !isMaximized &&
        RESIZE_HANDLES.map(({ edge, className }) => (
          <div
            key={edge}
            data-no-drag
            data-no-print
            onMouseDown={(e) => {
              if (e.button !== 0) return
              e.preventDefault()
              e.stopPropagation()
              void desktopBridge?.windowResize(edge)
            }}
            className={`fixed z-[60] ${className}`}
          />
        ))}
    </div>
  )
}
