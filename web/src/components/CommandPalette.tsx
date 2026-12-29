import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Clock,
  Eye,
  FileDown,
  FilePlus2,
  FolderOpen,
  FolderSearch,
  FolderTree,
  Hash,
  ListTree,
  PencilLine,
  Search,
  Trash2,
  Type,
} from 'lucide-react'
import { THEME_META, useAppStore } from '../stores/appStore'
import type { RecentFile, ThemeId, TocItem } from '../types'

interface PaletteItem {
  id: string
  group: string
  label: string
  subtitle?: string
  shortcut?: string
  icon: React.ReactNode
  swatch?: string
  keywords?: string
  onRun: () => void
}

export function CommandPalette({
  open,
  toc,
  isEditing,
  onClose,
  onOpenFile,
  onOpenFolder,
  onOpenFolderSearch,
  onOpenRecent,
  onToggleMode,
  onExportPdf,
  onJumpHeading,
}: {
  open: boolean
  toc: TocItem[]
  isEditing: boolean
  onClose: () => void
  onOpenFile: () => void
  onOpenFolder: () => void
  onOpenFolderSearch: () => void
  onOpenRecent: (file: RecentFile) => void
  onToggleMode: () => void
  onExportPdf: () => void
  onJumpHeading: (id: string) => void
}) {
  const recentFiles = useAppStore((s) => s.recentFiles)
  const clearRecent = useAppStore((s) => s.clearRecent)
  const newBlankDocument = useAppStore((s) => s.newBlankDocument)
  const leftPanel = useAppStore((s) => s.leftPanel)
  const toggleLeftPanel = useAppStore((s) => s.toggleLeftPanel)
  const setSearchOpen = useAppStore((s) => s.setSearchOpen)
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen)
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const tocOpen = leftPanel === 'toc'
  const folderOpen = leftPanel === 'folder'

  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
      window.setTimeout(() => inputRef.current?.focus(), 16)
    }
  }, [open])

  const allItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = []

    // 1. Recent files
    for (const file of recentFiles) {
      items.push({
        id: `recent:${file.path}`,
        group: '最近打开',
        label: file.title,
        subtitle: file.path,
        icon: <Clock size={14} />,
        keywords: `${file.title} ${file.path} recent 最近`,
        onRun: () => {
          onOpenRecent(file)
          onClose()
        },
      })
    }

    // 2. Common actions
    items.push(
      {
        id: 'act:open',
        group: '常用操作',
        label: '打开本地 Markdown 文件',
        shortcut: 'Ctrl+O',
        icon: <FolderOpen size={14} />,
        keywords: 'open file 打开 文件',
        onRun: () => {
          onClose()
          onOpenFile()
        },
      },
      {
        id: 'act:new',
        group: '常用操作',
        label: '新建空白文档',
        icon: <FilePlus2 size={14} />,
        keywords: 'new blank 新建 空白',
        onRun: () => {
          newBlankDocument()
          onClose()
        },
      },
      {
        id: 'act:mode',
        group: '常用操作',
        label: isEditing ? '返回阅读模式' : '进入辅助编辑模式',
        shortcut: isEditing ? 'Esc' : 'E',
        icon: isEditing ? <BookOpen size={14} /> : <PencilLine size={14} />,
        keywords: 'edit read 编辑 阅读',
        onRun: () => {
          onClose()
          onToggleMode()
        },
      },
      {
        id: 'act:pdf',
        group: '常用操作',
        label: '导出为 PDF',
        shortcut: 'Ctrl+Shift+P',
        icon: <FileDown size={14} />,
        keywords: 'export pdf print 导出 打印',
        onRun: () => {
          onClose()
          onExportPdf()
        },
      },
      {
        id: 'act:open-folder',
        group: '常用操作',
        label: '打开本地文件夹',
        icon: <FolderTree size={14} />,
        keywords: 'open folder directory workspace 文件夹 目录',
        onRun: () => {
          onClose()
          onOpenFolder()
        },
      },
      {
        id: 'act:folder-panel',
        group: '常用操作',
        label: folderOpen ? '收起文件夹侧栏' : '展开文件夹侧栏',
        shortcut: 'Ctrl+Shift+E',
        icon: <FolderTree size={14} />,
        keywords: 'folder sidebar tree 文件夹 侧栏',
        onRun: () => {
          toggleLeftPanel('folder')
          onClose()
        },
      },
      {
        id: 'act:toc',
        group: '常用操作',
        label: tocOpen ? '收起文档目录' : '展开文档目录',
        shortcut: 'Ctrl+\\',
        icon: <ListTree size={14} />,
        keywords: 'toc outline 目录 大纲',
        onRun: () => {
          toggleLeftPanel('toc')
          onClose()
        },
      },
      {
        id: 'act:folder-search',
        group: '常用操作',
        label: '在文件夹中全文搜索',
        shortcut: 'Ctrl+Shift+F',
        icon: <FolderSearch size={14} />,
        keywords: 'folder search grep 跨文件 全文 搜索',
        onRun: () => {
          onClose()
          onOpenFolderSearch()
        },
      },
      {
        id: 'act:focus-mode',
        group: '常用操作',
        label: settings.focusMode ? '关闭专注段落模式' : '开启专注段落模式',
        shortcut: 'Alt+F',
        icon: <Eye size={14} />,
        keywords: 'focus mode paragraph 专注 段落',
        onRun: () => {
          updateSettings({ focusMode: !settings.focusMode })
          onClose()
        },
      },
      {
        id: 'act:search',
        group: '常用操作',
        label: '页内查找',
        shortcut: 'Ctrl+F',
        icon: <Search size={14} />,
        keywords: 'find search 查找 搜索',
        onRun: () => {
          onClose()
          setSearchOpen(true)
        },
      },
      {
        id: 'act:settings',
        group: '常用操作',
        label: '排版与系统设置',
        icon: <Type size={14} />,
        keywords: 'settings font theme 设置 字体 排版',
        onRun: () => {
          onClose()
          setSettingsOpen(true)
        },
      },
    )

    if (recentFiles.length > 0) {
      items.push({
        id: 'act:clear-recent',
        group: '常用操作',
        label: '清空最近打开记录',
        icon: <Trash2 size={14} />,
        keywords: 'clear recent 清空 最近',
        onRun: () => {
          clearRecent()
          onClose()
        },
      })
    }

    // 3. Themes
    for (const themeId of Object.keys(THEME_META) as ThemeId[]) {
      const meta = THEME_META[themeId]
      items.push({
        id: `theme:${themeId}`,
        group: '切换主题',
        label: meta.label,
        subtitle: settings.theme === themeId ? '当前主题' : undefined,
        swatch: meta.bg,
        icon: (
          <span
            className="h-3.5 w-3.5 rounded-full border border-black/15"
            style={{ background: meta.bg, boxShadow: `inset 0 0 0 3px ${meta.accent}` }}
          />
        ),
        keywords: `theme 主题 ${meta.label} ${themeId}`,
        onRun: () => {
          updateSettings({ theme: themeId })
          onClose()
        },
      })
    }

    // 4. Current document headings
    for (const h of toc) {
      items.push({
        id: `toc:${h.id}`,
        group: '跳转到章节',
        label: h.text,
        subtitle: `H${h.level}`,
        icon: <Hash size={13} />,
        keywords: `${h.text} 章节 标题 heading`,
        onRun: () => {
          onClose()
          onJumpHeading(h.id)
        },
      })
    }

    return items
  }, [
    clearRecent,
    folderOpen,
    isEditing,
    newBlankDocument,
    onClose,
    onExportPdf,
    onJumpHeading,
    onOpenFile,
    onOpenFolder,
    onOpenFolderSearch,
    onOpenRecent,
    onToggleMode,
    recentFiles,
    setSearchOpen,
    setSettingsOpen,
    settings.focusMode,
    settings.theme,
    toc,
    tocOpen,
    toggleLeftPanel,
    updateSettings,
  ])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return allItems
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.subtitle?.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.keywords?.toLowerCase().includes(q),
    )
  }, [allItems, query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    if (!open) return
    const activeEl = listRef.current?.querySelector<HTMLElement>(`[data-idx="${activeIndex}"]`)
    activeEl?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, open])

  if (!open) return null

  const grouped: Array<{ group: string; items: Array<{ item: PaletteItem; index: number }> }> = []
  filtered.forEach((item, index) => {
    const existing = grouped.find((g) => g.group === item.group)
    if (existing) {
      existing.items.push({ item, index })
    } else {
      grouped.push({ group: item.group, items: [{ item, index }] })
    }
  })

  return (
    <div
      data-no-print
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh] backdrop-blur-[2px]"
      style={{ background: 'rgba(15, 14, 12, 0.28)' }}
      onMouseDown={onClose}
    >
      <div
        className="ml-animate-in flex max-h-[68vh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border backdrop-blur-2xl"
        style={{
          background: 'var(--ml-bg-surface)',
          borderColor: 'var(--ml-border-strong)',
          boxShadow: 'var(--ml-shadow)',
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-2.5 border-b px-4 py-3"
          style={{ borderColor: 'var(--ml-border)' }}
        >
          <Search size={16} style={{ color: 'var(--ml-text-muted)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                onClose()
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIndex((i) =>
                  filtered.length ? (i - 1 + filtered.length) % filtered.length : 0,
                )
              } else if (e.key === 'Enter') {
                e.preventDefault()
                filtered[activeIndex]?.onRun()
              }
            }}
            placeholder="搜索最近文件、章节、主题或命令…"
            className="flex-1 bg-transparent text-[14px] outline-none"
            style={{ color: 'var(--ml-text-heading)' }}
          />
          <kbd
            className="rounded border px-1.5 py-0.5 font-mono text-[10px]"
            style={{ borderColor: 'var(--ml-border)', color: 'var(--ml-text-muted)' }}
          >
            Esc
          </kbd>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto px-2 py-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--ml-text-muted)' }}>
              没有匹配的命令或章节
            </div>
          ) : (
            grouped.map(({ group, items }) => (
              <div key={group} className="mb-2 last:mb-0">
                <div
                  className="px-2.5 pb-1 pt-1.5 text-[10.5px] font-semibold uppercase tracking-widest"
                  style={{ color: 'var(--ml-text-muted)' }}
                >
                  {group}
                </div>
                {items.map(({ item, index }) => {
                  const active = index === activeIndex
                  return (
                    <button
                      key={item.id}
                      data-idx={index}
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={item.onRun}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors"
                      style={{
                        background: active ? 'var(--ml-accent-soft)' : 'transparent',
                        color: active ? 'var(--ml-text-heading)' : 'var(--ml-text)',
                      }}
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          color: active ? 'var(--ml-accent)' : 'var(--ml-text-secondary)',
                        }}
                      >
                        {item.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium">{item.label}</div>
                        {item.subtitle && (
                          <div
                            className="truncate text-[11px]"
                            style={{ color: 'var(--ml-text-muted)' }}
                          >
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                      {item.shortcut && (
                        <kbd
                          className="shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10.5px]"
                          style={{
                            borderColor: 'var(--ml-border)',
                            color: 'var(--ml-text-muted)',
                            background: 'var(--ml-bg-elevated)',
                          }}
                        >
                          {item.shortcut}
                        </kbd>
                      )}
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>

        <div
          className="flex items-center justify-between border-t px-4 py-2 text-[11px]"
          style={{ borderColor: 'var(--ml-border)', color: 'var(--ml-text-muted)' }}
        >
          <span>↑↓ 选择 · Enter 执行</span>
          <span>MarkLeaf 命令面板</span>
        </div>
      </div>
    </div>
  )
}
