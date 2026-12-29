import { useRef, useState } from 'react'
import {
  ArrowUpCircle,
  BookOpen,
  Command,
  FileDown,
  FolderOpen,
  FolderTree,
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
import type { SnapPreset, UpdateCheckResult } from '../types'
import { BrandMark } from './BrandMark'

const SNAP_OPTIONS: Array<{ preset: SnapPreset; label: string }> = [
  { preset: 'left', label: '左半屏' },
  { preset: 'right', label: '右半屏' },
  { preset: 'center', label: '舒适居中' },
  { preset: 'maximize', label: '最大化 / 还原' },
]

export function TitleBar({
  isQuiet,
  hasToc,
  updateInfo,
  onOpenFile,
  onToggleFolderPanel,
  onCloseTab,
  onToggleMode,
  onOpenPalette,
  onExportPdf,
}: {
  isQuiet: boolean
  hasToc: boolean
  updateInfo: UpdateCheckResult | null
  onOpenFile: () => void
  onToggleFolderPanel: () => void
  onCloseTab: (id: string) => void
  onToggleMode: () => void
  onOpenPalette: () => void
  onExportPdf: () => void
}) {
  const tabs = useAppStore((s) => s.tabs)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const setActiveTab = useAppStore((s) => s.setActiveTab)
  const newBlankDocument = useAppStore((s) => s.newBlankDocument)
  const leftPanel = useAppStore((s) => s.leftPanel)
  const toggleLeftPanel = useAppStore((s) => s.toggleLeftPanel)
  const searchOpen = useAppStore((s) => s.searchOpen)
  const setSearchOpen = useAppStore((s) => s.setSearchOpen)
  const settingsOpen = useAppStore((s) => s.settingsOpen)
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen)
  const autoHideChrome = useAppStore((s) => s.settings.autoHideChrome)

  const [snapOpen, setSnapOpen] = useState(false)
  const snapEnterTimer = useRef<number | null>(null)
  const snapLeaveTimer = useRef<number | null>(null)

  const activeTab = tabs.find((t) => t.id === activeTabId)
  const isEditing = activeTab?.mode === 'edit'
  const tocOpen = leftPanel === 'toc'
  const folderOpen = leftPanel === 'folder'

  const handleSnapEnter = () => {
    if (snapLeaveTimer.current) {
      window.clearTimeout(snapLeaveTimer.current)
      snapLeaveTimer.current = null
    }
    if (!snapOpen) {
      snapEnterTimer.current = window.setTimeout(() => setSnapOpen(true), 320)
    }
  }

  const handleSnapLeave = () => {
    if (snapEnterTimer.current) {
      window.clearTimeout(snapEnterTimer.current)
      snapEnterTimer.current = null
    }
    snapLeaveTimer.current = window.setTimeout(() => setSnapOpen(false), 180)
  }

  const triggerSnap = (preset: SnapPreset) => {
    setSnapOpen(false)
    void desktopBridge?.snapWindow(preset)
  }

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
        autoHideChrome && isQuiet && !isEditing && leftPanel === 'none' && !settingsOpen && !searchOpen && !snapOpen
          ? 'is-quiet'
          : ''
      }`}
      style={{
        background: 'var(--ml-bg-surface)',
        borderColor: isQuiet && !isEditing ? 'transparent' : 'var(--ml-border)',
      }}
    >
      {/* Left: Brand, Folder tree, TOC, Open file */}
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
          onClick={onToggleFolderPanel}
          className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-[var(--ml-bg-hover)]"
          style={{
            background: folderOpen ? 'var(--ml-accent-soft)' : 'transparent',
            color: folderOpen ? 'var(--ml-accent)' : 'var(--ml-text-secondary)',
          }}
          title="本地文件夹侧栏 (Ctrl+Shift+E)"
        >
          <FolderTree size={15} />
        </button>

        <button
          type="button"
          onClick={() => toggleLeftPanel('toc')}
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

      {/* Right: Quiet update pill, Mode switch, Palette, Export PDF, Search, Typography, Window controls */}
      <div className="flex shrink-0 items-center gap-1">
        {updateInfo?.hasUpdate && (
          <button
            type="button"
            onClick={() => void desktopBridge?.openExternal(updateInfo.url)}
            className="mr-1 flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-medium transition-opacity hover:opacity-90"
            style={{
              background: 'var(--ml-accent-soft)',
              borderColor: 'var(--ml-accent)',
              color: 'var(--ml-accent)',
            }}
            title={`发现新版本 v${updateInfo.latestVersion}（当前 v${updateInfo.currentVersion}），点击前往下载`}
          >
            <ArrowUpCircle size={12} />
            <span>v{updateInfo.latestVersion}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleMode}
          className="flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-all"
          style={{
            background: isEditing ? 'var(--ml-accent)' : 'transparent',
            borderColor: isEditing ? 'var(--ml-accent)' : 'var(--ml-border)',
            color: isEditing ? '#ffffff' : 'var(--ml-text-secondary)',
          }}
          title={isEditing ? '返回阅读模式并定位 (Ctrl+E / Esc)' : '进入辅助编辑 (E / 双击段落)'}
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
            className="relative ml-1.5 flex items-center border-l pl-1.5"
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

            <div
              className="relative"
              onMouseEnter={handleSnapEnter}
              onMouseLeave={handleSnapLeave}
            >
              <button
                type="button"
                onClick={() => triggerSnap('maximize')}
                className="flex h-7 w-8 items-center justify-center rounded-md hover:bg-[var(--ml-bg-hover)]"
                style={{ color: 'var(--ml-text-secondary)' }}
                title="最大化 / 还原（悬停选择分屏布局）"
              >
                <Square size={11} />
              </button>

              {snapOpen && (
                <div
                  data-no-drag
                  className="ml-animate-in absolute right-0 top-[34px] z-50 w-[164px] rounded-xl border p-2 backdrop-blur-xl"
                  style={{
                    background: 'var(--ml-bg-surface)',
                    borderColor: 'var(--ml-border-strong)',
                    boxShadow: 'var(--ml-shadow)',
                  }}
                >
                  <div
                    className="mb-1.5 px-1 text-[10.5px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--ml-text-muted)' }}
                  >
                    分屏布局
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SNAP_OPTIONS.map(({ preset, label }) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => triggerSnap(preset)}
                        className="flex flex-col items-center gap-1 rounded-lg border px-1.5 py-2 text-[11px] transition-colors hover:border-[var(--ml-accent)] hover:bg-[var(--ml-accent-soft)]"
                        style={{
                          borderColor: 'var(--ml-border)',
                          color: 'var(--ml-text-secondary)',
                        }}
                      >
                        <div
                          className="relative h-5 w-8 overflow-hidden rounded-[3px] border"
                          style={{ borderColor: 'var(--ml-border-strong)' }}
                        >
                          {preset === 'left' && (
                            <div
                              className="h-full w-1/2"
                              style={{ background: 'var(--ml-accent)' }}
                            />
                          )}
                          {preset === 'right' && (
                            <div
                              className="ml-auto h-full w-1/2"
                              style={{ background: 'var(--ml-accent)' }}
                            />
                          )}
                          {preset === 'center' && (
                            <div
                              className="mx-auto my-[2px] h-[14px] w-3/5 rounded-[1px]"
                              style={{ background: 'var(--ml-accent)' }}
                            />
                          )}
                          {preset === 'maximize' && (
                            <div
                              className="h-full w-full opacity-80"
                              style={{ background: 'var(--ml-accent)' }}
                            />
                          )}
                        </div>
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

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
