import {
  BookOpen,
  Command,
  FileDown,
  FolderOpen,
  ListTree,
  Minus,
  PencilLine,
  Plus,
  Search,
  Square,
  Type,
  X,
} from 'lucide-react'
import { desktopBridge } from '../core/bridge'
import { useAppStore } from '../stores/appStore'
import { BrandMark } from './BrandMark'

export function TitleBar({
  isQuiet,
  hasToc,
  onOpenFile,
  onCloseTab,
  onToggleMode,
  onOpenPalette,
  onExportPdf,
}: {
  isQuiet: boolean
  hasToc: boolean
  onOpenFile: () => void
  onCloseTab: (id: string) => void
  onToggleMode: () => void
  onOpenPalette: () => void
  onExportPdf: () => void
}) {
  const tabs = useAppStore((s) => s.tabs)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const setActiveTab = useAppStore((s) => s.setActiveTab)
  const newBlankDocument = useAppStore((s) => s.newBlankDocument)
  const tocOpen = useAppStore((s) => s.tocOpen)
  const setTocOpen = useAppStore((s) => s.setTocOpen)
  const searchOpen = useAppStore((s) => s.searchOpen)
  const setSearchOpen = useAppStore((s) => s.setSearchOpen)
  const settingsOpen = useAppStore((s) => s.settingsOpen)
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen)
  const autoHideChrome = useAppStore((s) => s.settings.autoHideChrome)

  const activeTab = tabs.find((t) => t.id === activeTabId)
  const isEditing = activeTab?.mode === 'edit'

  return (
    <header
      onMouseDown={(e) => {
        if (!desktopBridge || e.button !== 0) return
        const target = e.target as HTMLElement
        if (target.closest('button, input, [data-no-drag]')) return
        void desktopBridge.windowDrag()
      }}
      onDoubleClick={(e) => {
        if (!desktopBridge) return
        const target = e.target as HTMLElement
        if (target.closest('button, input, [data-no-drag]')) return
        void desktopBridge.windowAction('maximize')
      }}
      className={`ml-titlebar fixed left-0 right-0 top-0 z-40 flex h-[44px] items-center border-b px-2.5 backdrop-blur-xl select-none ${
        autoHideChrome && isQuiet && !isEditing && !tocOpen && !settingsOpen && !searchOpen
          ? 'is-quiet'
          : ''
      }`}
      style={{
        background: 'var(--ml-bg-surface)',
        borderColor: isQuiet && !isEditing ? 'transparent' : 'var(--ml-border)',
      }}
    >
      {/* Left: Brand & TOC toggle */}
      <div className="flex shrink-0 items-center gap-1">
        <div
          className="flex items-center gap-1.5 rounded-lg px-1.5 py-1"
          style={{ color: 'var(--ml-text-heading)' }}
          title="MarkLeaf 轻阅"
        >
          <BrandMark size={21} />
        </div>

        <button
          type="button"
          onClick={() => setTocOpen(!tocOpen)}
          className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-[var(--ml-bg-hover)]"
          style={{
            background: tocOpen ? 'var(--ml-accent-soft)' : 'transparent',
            color: tocOpen ? 'var(--ml-accent)' : 'var(--ml-text-secondary)',
            opacity: hasToc || tocOpen ? 1 : 0.45,
          }}
          title="目录 (Ctrl+\)"
        >
          <ListTree size={15} />
        </button>

        <button
          type="button"
          onClick={onOpenFile}
          className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-[var(--ml-bg-hover)]"
          style={{ color: 'var(--ml-text-secondary)' }}
          title="打开文件 (Ctrl+O)"
        >
          <FolderOpen size={15} />
        </button>
      </div>

      {/* Center: Compact scrollable tab strip */}
      <div className="no-scrollbar mx-2 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const active = tab.id === activeTabId
          const dirty = tab.content !== tab.savedContent
          return (
            <div
              key={tab.id}
              data-no-drag
              onClick={() => setActiveTab(tab.id)}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault()
                  onCloseTab(tab.id)
                }
              }}
              className="group flex h-[29px] max-w-[200px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] transition-all"
              style={{
                background: active ? 'var(--ml-bg-elevated)' : 'transparent',
                borderColor: active ? 'var(--ml-border)' : 'transparent',
                color: active ? 'var(--ml-text-heading)' : 'var(--ml-text-secondary)',
                fontWeight: active ? 560 : 400,
                boxShadow: active ? '0 1px 2px rgba(0,0,0,0.05)' : 'none',
              }}
              title={tab.path ?? tab.title}
            >
              <span className="truncate">{tab.title}</span>
              {dirty ? (
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full group-hover:hidden"
                  style={{ background: 'var(--ml-accent)' }}
                />
              ) : null}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onCloseTab(tab.id)
                }}
                className={`ml-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded hover:bg-[var(--ml-bg-hover)] ${
                  dirty
                    ? 'hidden group-hover:flex'
                    : active
                      ? 'opacity-60 hover:opacity-100'
                      : 'opacity-0 group-hover:opacity-70'
                }`}
                title="关闭标签 (Ctrl+W)"
              >
                <X size={11} />
              </button>
            </div>
          )
        })}

        <button
          type="button"
          onClick={newBlankDocument}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-[var(--ml-bg-hover)]"
          style={{ color: 'var(--ml-text-muted)' }}
          title="新建空白文档"
        >
          <Plus size={14} />
        </button>
      </div>

      {/* Right: Mode switch, Palette, Export PDF, Search, Typography, Window controls */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onToggleMode}
          className="flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-all"
          style={{
            background: isEditing ? 'var(--ml-accent)' : 'transparent',
            borderColor: isEditing ? 'var(--ml-accent)' : 'var(--ml-border)',
            color: isEditing ? '#ffffff' : 'var(--ml-text-secondary)',
          }}
          title={isEditing ? '返回阅读模式 (Ctrl+E / Esc)' : '进入辅助编辑 (E / 双击段落)'}
        >
          {isEditing ? <BookOpen size={13} /> : <PencilLine size={13} />}
          <span>{isEditing ? '返回阅读' : '编辑'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenPalette}
          className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-[var(--ml-bg-hover)]"
          style={{ color: 'var(--ml-text-secondary)' }}
          title="命令面板与最近文件 (Ctrl+K)"
        >
          <Command size={14} />
        </button>

        <button
          type="button"
          onClick={onExportPdf}
          className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-[var(--ml-bg-hover)]"
          style={{ color: 'var(--ml-text-secondary)' }}
          title="导出为 PDF (Ctrl+Shift+P)"
        >
          <FileDown size={14} />
        </button>

        <button
          type="button"
          onClick={() => setSearchOpen(!searchOpen)}
          className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-[var(--ml-bg-hover)]"
          style={{
            background: searchOpen ? 'var(--ml-accent-soft)' : 'transparent',
            color: searchOpen ? 'var(--ml-accent)' : 'var(--ml-text-secondary)',
          }}
          title="页内查找 (Ctrl+F)"
        >
          <Search size={14} />
        </button>

        <button
          type="button"
          data-settings-trigger
          onClick={() => setSettingsOpen(!settingsOpen)}
          className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-[var(--ml-bg-hover)]"
          style={{
            background: settingsOpen ? 'var(--ml-accent-soft)' : 'transparent',
            color: settingsOpen ? 'var(--ml-accent)' : 'var(--ml-text-secondary)',
          }}
          title="主题与排版设置"
        >
          <Type size={15} />
        </button>

        {desktopBridge && (
          <div
            className="ml-1.5 flex items-center border-l pl-1.5"
            style={{ borderColor: 'var(--ml-border)' }}
          >
            <button
              type="button"
              onClick={() => void desktopBridge?.windowAction('minimize')}
              className="flex h-7 w-8 items-center justify-center rounded-md hover:bg-[var(--ml-bg-hover)]"
              style={{ color: 'var(--ml-text-secondary)' }}
              title="最小化"
            >
              <Minus size={13} />
            </button>
            <button
              type="button"
              onClick={() => void desktopBridge?.windowAction('maximize')}
              className="flex h-7 w-8 items-center justify-center rounded-md hover:bg-[var(--ml-bg-hover)]"
              style={{ color: 'var(--ml-text-secondary)' }}
              title="最大化 / 还原"
            >
              <Square size={11} />
            </button>
            <button
              type="button"
              onClick={() => void desktopBridge?.windowAction('close')}
              className="flex h-7 w-8 items-center justify-center rounded-md hover:bg-red-500 hover:text-white"
              style={{ color: 'var(--ml-text-secondary)' }}
              title="关闭"
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
