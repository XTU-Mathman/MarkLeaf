import { useEffect, useRef, useState } from 'react'
import { desktopBridge } from '../core/bridge'
import { FONT_OPTIONS, THEME_META, WIDTH_OPTIONS, useAppStore } from '../stores/appStore'
import type { FontId, ThemeId, WidthId, WindowsIntegrationStatus } from '../types'

export function SettingsPopover({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const settings = useAppStore((s) => s.settings)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const showToast = useAppStore((s) => s.showToast)
  const panelRef = useRef<HTMLDivElement>(null)
  const [winStatus, setWinStatus] = useState<WindowsIntegrationStatus | null>(null)
  const [winBusy, setWinBusy] = useState(false)

  useEffect(() => {
    if (!open || !desktopBridge) return
    let cancelled = false
    void desktopBridge.getWindowsIntegrationStatus().then((status) => {
      if (!cancelled) setWinStatus(status)
    })
    return () => {
      cancelled = true
    }
  }, [open])

  const toggleIntegration = async (field: 'contextMenu' | 'fileAssociation', value: boolean) => {
    if (!desktopBridge || winBusy) return
    setWinBusy(true)
    try {
      const updated = await desktopBridge.setWindowsIntegration({ [field]: value })
      setWinStatus(updated)
      if (field === 'contextMenu') {
        showToast(value ? '已添加右键“用 MarkLeaf 阅读”' : '已移除右键菜单', 'success')
      } else {
        showToast(
          value ? '已注册 .md 打开方式（可在“打开方式”中选择）' : '已取消 .md 打开方式注册',
          'success',
        )
      }
    } catch (err) {
      showToast(`设置失败：${err instanceof Error ? err.message : '未知错误'}`, 'warn')
    } finally {
      setWinBusy(false)
    }
  }

  useEffect(() => {
    if (!open) return
    const handlePointer = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement
        if (!target.closest('[data-settings-trigger]')) {
          onClose()
        }
      }
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('mousedown', handlePointer)
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('mousedown', handlePointer)
      window.removeEventListener('keydown', handleKey)
    }
  }, [open, onClose])

  if (!open) return null

  const themes = Object.keys(THEME_META) as ThemeId[]
  const fonts = Object.keys(FONT_OPTIONS) as FontId[]
  const widths = Object.keys(WIDTH_OPTIONS) as WidthId[]

  return (
    <div
      ref={panelRef}
      className="ml-animate-in fixed right-4 top-[50px] z-40 w-[300px] rounded-2xl border p-4 backdrop-blur-xl"
      style={{
        background: 'var(--ml-bg-surface)',
        borderColor: 'var(--ml-border-strong)',
        boxShadow: 'var(--ml-shadow)',
      }}
    >
      {/* Theme swatches */}
      <div className="mb-4">
        <div
          className="mb-2 text-[11px] font-semibold uppercase tracking-widest"
          style={{ color: 'var(--ml-text-muted)' }}
        >
          阅读主题
        </div>
        <div className="grid grid-cols-2 gap-2">
          {themes.map((id) => {
            const meta = THEME_META[id]
            const active = settings.theme === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => updateSettings({ theme: id })}
                className="flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition-all"
                style={{
                  background: meta.bg,
                  color: meta.fg,
                  borderColor: active ? meta.accent : 'var(--ml-border)',
                  boxShadow: active ? `0 0 0 1.5px ${meta.accent}` : 'none',
                }}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                  style={{ background: meta.accent }}
                />
                <span className="font-medium">{meta.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Font family */}
      <div className="mb-4">
        <div
          className="mb-2 text-[11px] font-semibold uppercase tracking-widest"
          style={{ color: 'var(--ml-text-muted)' }}
        >
          正文字体
        </div>
        <div
          className="grid grid-cols-4 gap-1 rounded-xl p-1"
          style={{ background: 'var(--ml-bg-hover)' }}
        >
          {fonts.map((id) => {
            const active = settings.font === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => updateSettings({ font: id })}
                className="rounded-lg py-1.5 text-xs transition-all"
                style={{
                  fontFamily: FONT_OPTIONS[id].css,
                  background: active ? 'var(--ml-bg-elevated)' : 'transparent',
                  color: active ? 'var(--ml-text-heading)' : 'var(--ml-text-secondary)',
                  fontWeight: active ? 600 : 400,
                  boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                {FONT_OPTIONS[id].label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Font size */}
      <div className="mb-3.5">
        <div className="mb-1 flex items-center justify-between text-xs">
          <span style={{ color: 'var(--ml-text-secondary)' }}>字号</span>
          <span className="font-mono text-[11px]" style={{ color: 'var(--ml-text-muted)' }}>
            {settings.fontSize}px
          </span>
        </div>
        <input
          type="range"
          min={14}
          max={22}
          step={0.5}
          value={settings.fontSize}
          onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
          className="w-full accent-[var(--ml-accent)]"
        />
      </div>

      {/* Line height */}
      <div className="mb-4">
        <div className="mb-1 flex items-center justify-between text-xs">
          <span style={{ color: 'var(--ml-text-secondary)' }}>行高</span>
          <span className="font-mono text-[11px]" style={{ color: 'var(--ml-text-muted)' }}>
            {settings.lineHeight.toFixed(2)}
          </span>
        </div>
        <input
          type="range"
          min={1.55}
          max={2.15}
          step={0.05}
          value={settings.lineHeight}
          onChange={(e) => updateSettings({ lineHeight: Number(e.target.value) })}
          className="w-full accent-[var(--ml-accent)]"
        />
      </div>

      {/* Page width */}
      <div className="mb-4">
        <div
          className="mb-2 text-[11px] font-semibold uppercase tracking-widest"
          style={{ color: 'var(--ml-text-muted)' }}
        >
          版心宽度
        </div>
        <div
          className="grid grid-cols-4 gap-1 rounded-xl p-1"
          style={{ background: 'var(--ml-bg-hover)' }}
        >
          {widths.map((id) => {
            const active = settings.width === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => updateSettings({ width: id })}
                className="rounded-lg py-1.5 text-xs transition-all"
                style={{
                  background: active ? 'var(--ml-bg-elevated)' : 'transparent',
                  color: active ? 'var(--ml-text-heading)' : 'var(--ml-text-secondary)',
                  fontWeight: active ? 600 : 400,
                  boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                {WIDTH_OPTIONS[id].label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Toggles */}
      <div
        className="space-y-2.5 border-t pt-3 text-xs"
        style={{ borderColor: 'var(--ml-border)', color: 'var(--ml-text-secondary)' }}
      >
        <label className="flex cursor-pointer items-center justify-between">
          <span>专注段落模式 (Alt+F)</span>
          <input
            type="checkbox"
            checked={settings.focusMode}
            onChange={(e) => updateSettings({ focusMode: e.target.checked })}
            className="h-3.5 w-3.5 accent-[var(--ml-accent)]"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between">
          <span>中英文视觉留白（不改源文件）</span>
          <input
            type="checkbox"
            checked={settings.cjkSpacing}
            onChange={(e) => updateSettings({ cjkSpacing: e.target.checked })}
            className="h-3.5 w-3.5 accent-[var(--ml-accent)]"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between">
          <span>阅读时自动淡出顶栏</span>
          <input
            type="checkbox"
            checked={settings.autoHideChrome}
            onChange={(e) => updateSettings({ autoHideChrome: e.target.checked })}
            className="h-3.5 w-3.5 accent-[var(--ml-accent)]"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between">
          <span>显示 Frontmatter 信息卡</span>
          <input
            type="checkbox"
            checked={settings.showFrontmatter}
            onChange={(e) => updateSettings({ showFrontmatter: e.target.checked })}
            className="h-3.5 w-3.5 accent-[var(--ml-accent)]"
          />
        </label>
      </div>

      {/* Windows Explorer integration (desktop host only) */}
      {desktopBridge && winStatus && (
        <div
          className="mt-3 space-y-2.5 border-t pt-3 text-xs"
          style={{ borderColor: 'var(--ml-border)', color: 'var(--ml-text-secondary)' }}
        >
          <div
            className="text-[11px] font-semibold uppercase tracking-widest"
            style={{ color: 'var(--ml-text-muted)' }}
          >
            Windows 系统集成
          </div>
          <label className="flex cursor-pointer items-center justify-between">
            <span>右键「用 MarkLeaf 阅读」</span>
            <input
              type="checkbox"
              disabled={winBusy}
              checked={winStatus.contextMenu}
              onChange={(e) => void toggleIntegration('contextMenu', e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--ml-accent)]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between">
            <span>注册 .md 打开方式</span>
            <input
              type="checkbox"
              disabled={winBusy}
              checked={winStatus.fileAssociation}
              onChange={(e) => void toggleIntegration('fileAssociation', e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--ml-accent)]"
            />
          </label>
          <button
            type="button"
            onClick={() => void desktopBridge?.openLogsFolder()}
            className="mt-1 w-full rounded-lg border py-1.5 text-center text-[11.5px] transition-colors hover:bg-[var(--ml-bg-hover)]"
            style={{ borderColor: 'var(--ml-border)', color: 'var(--ml-text-muted)' }}
          >
            打开本地诊断日志目录
          </button>
        </div>
      )}
    </div>
  )
}
