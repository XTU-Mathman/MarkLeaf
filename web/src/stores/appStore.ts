import { create } from 'zustand'
import type {
  FolderNode,
  FolderScanResult,
  FontId,
  LeftPanelMode,
  ReaderSettings,
  RecentFile,
  TabDoc,
  ThemeId,
  WidthId,
} from '../types'
import { WELCOME_MARKDOWN } from '../core/welcomeDoc'

const SETTINGS_KEY = 'markleaf.settings.v1'
const RECENT_KEY = 'markleaf.recent.v1'
const SCROLL_KEY = 'markleaf.scroll.v1'

// In-memory live scroll positions per tab so scrolling never triggers Zustand/React re-renders
const tabScrollCache = new Map<string, number>()

export function getTabScrollTop(tabId: string, fallback: number): number {
  return tabScrollCache.get(tabId) ?? fallback
}

export const THEME_META: Record<
  ThemeId,
  { label: string; bg: string; fg: string; accent: string; isDark: boolean }
> = {
  paper: { label: '纸感暖白', bg: '#f8f4ec', fg: '#2c2924', accent: '#9a622e', isDark: false },
  pure: { label: '纯净亮白', bg: '#ffffff', fg: '#1f2328', accent: '#2563eb', isDark: false },
  dusk: { label: '暖灰夜读', bg: '#1e1f22', fg: '#dbd9d4', accent: '#d4a373', isDark: true },
  oled: { label: '深黑护眼', bg: '#0b0c0e', fg: '#d4d4d8', accent: '#8ab4f8', isDark: true },
}

export const FONT_OPTIONS: Record<FontId, { label: string; css: string }> = {
  sans: { label: '黑体', css: 'var(--ml-font-sans)' },
  serif: { label: '宋体', css: 'var(--ml-font-serif)' },
  kai: { label: '文楷', css: 'var(--ml-font-kai)' },
  mono: { label: '等宽', css: 'var(--ml-font-mono)' },
}

export const WIDTH_OPTIONS: Record<WidthId, { label: string; css: string }> = {
  compact: { label: '紧凑', css: '640px' },
  standard: { label: '标准', css: '740px' },
  wide: { label: '宽幅', css: '920px' },
  full: { label: '铺满', css: '100%' },
}

const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'paper',
  font: 'sans',
  fontSize: 16.5,
  lineHeight: 1.82,
  width: 'standard',
  autoHideChrome: true,
  showFrontmatter: true,
  focusMode: false,
  cjkSpacing: true,
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...(JSON.parse(raw) as T) }
  } catch {
    return fallback
  }
}

function loadArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function loadScrollMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(SCROLL_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as Record<string, number>
  } catch {
    return {}
  }
}

function saveScrollPosition(docKey: string, scrollTop: number) {
  try {
    const map = loadScrollMap()
    map[docKey] = Math.round(scrollTop)
    const keys = Object.keys(map)
    if (keys.length > 200) {
      delete map[keys[0]]
    }
    localStorage.setItem(SCROLL_KEY, JSON.stringify(map))
  } catch {
    // ignore quota errors
  }
}

export function getSavedScrollPosition(docKey: string): number {
  const map = loadScrollMap()
  return map[docKey] ?? 0
}

export function detectEol(text: string): '\r\n' | '\n' {
  const crlf = (text.match(/\r\n/g) ?? []).length
  const lfOnly = (text.match(/(?<!\r)\n/g) ?? []).length
  return crlf > lfOnly ? '\r\n' : '\n'
}

function normalizeTitle(name: string): string {
  return name.replace(/\.(md|markdown|mdown|mkd|txt)$/i, '') || name
}

function createWelcomeTab(): TabDoc {
  return {
    id: 'welcome',
    path: null,
    title: '欢迎使用 MarkLeaf',
    savedContent: WELCOME_MARKDOWN,
    content: WELCOME_MARKDOWN,
    eol: '\n',
    isWelcome: true,
    mode: 'read',
    editTargetLine: null,
    readTargetLine: null,
    scrollTop: 0,
    updatedAt: Date.now(),
  }
}

function makeTabId(): string {
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

interface AppState {
  tabs: TabDoc[]
  activeTabId: string
  settings: ReaderSettings
  recentFiles: RecentFile[]
  leftPanel: LeftPanelMode
  searchOpen: boolean
  settingsOpen: boolean
  folderRootPath: string | null
  folderRootName: string | null
  folderTree: FolderNode[]
  folderTruncated: boolean
  toast: { message: string; tone?: 'info' | 'success' | 'warn' } | null

  // Actions
  openDocument: (doc: {
    path: string | null
    name: string
    content: string
    webHandle?: FileSystemFileHandle | null
    targetLine?: number | null
  }) => void
  newBlankDocument: () => void
  closeTab: (id: string) => void
  setActiveTab: (id: string) => void
  updateContent: (id: string, content: string) => void
  markSaved: (id: string, content: string, newPath?: string, newName?: string) => void
  applyExternalChange: (path: string, content: string) => void
  setMode: (id: string, mode: 'read' | 'edit', targetLine?: number | null) => void
  clearReadTargetLine: (id: string) => void
  setScrollTop: (id: string, scrollTop: number) => void
  updateSettings: (partial: Partial<ReaderSettings>) => void
  setLeftPanel: (panel: LeftPanelMode) => void
  toggleLeftPanel: (panel: 'toc' | 'folder') => void
  setFolderScan: (scan: FolderScanResult | null) => void
  setSearchOpen: (open: boolean) => void
  setSettingsOpen: (open: boolean) => void
  showToast: (message: string, tone?: 'info' | 'success' | 'warn') => void
  clearToast: () => void
  clearRecent: () => void
}

let toastTimer: number | null = null

export const useAppStore = create<AppState>((set, get) => {
  const initialTab = createWelcomeTab()
  return {
    tabs: [initialTab],
    activeTabId: initialTab.id,
    settings: loadJson<ReaderSettings>(SETTINGS_KEY, DEFAULT_SETTINGS),
    recentFiles: loadArray<RecentFile>(RECENT_KEY),
    leftPanel: 'none',
    searchOpen: false,
    settingsOpen: false,
    folderRootPath: null,
    folderRootName: null,
    folderTree: [],
    folderTruncated: false,
    toast: null,

    openDocument: ({ path, name, content, webHandle, targetLine = null }) => {
      const { tabs, recentFiles } = get()
      const eol = detectEol(content)

      if (path) {
        const existing = tabs.find((t) => t.path?.toLowerCase() === path.toLowerCase())
        if (existing) {
          set((state) => ({
            activeTabId: existing.id,
            tabs: targetLine
              ? state.tabs.map((t) =>
                  t.id === existing.id ? { ...t, mode: 'read', readTargetLine: targetLine } : t,
                )
              : state.tabs,
          }))
          return
        }
      }

      const savedScroll = path ? getSavedScrollPosition(path) : 0
      const newTab: TabDoc = {
        id: makeTabId(),
        path,
        title: normalizeTitle(name),
        savedContent: content,
        content,
        eol,
        webHandle: webHandle ?? null,
        mode: 'read',
        editTargetLine: null,
        readTargetLine: targetLine,
        scrollTop: savedScroll,
        updatedAt: Date.now(),
      }

      const shouldReplaceWelcome =
        tabs.length === 1 && tabs[0].isWelcome && tabs[0].content === tabs[0].savedContent

      const nextTabs = shouldReplaceWelcome ? [newTab] : [...tabs, newTab]

      let nextRecent = recentFiles
      if (path) {
        nextRecent = [
          { path, title: normalizeTitle(name), lastOpened: Date.now() },
          ...recentFiles.filter((r) => r.path.toLowerCase() !== path.toLowerCase()),
        ].slice(0, 12)
        try {
          localStorage.setItem(RECENT_KEY, JSON.stringify(nextRecent))
        } catch {
          // ignore
        }
      }

      set({
        tabs: nextTabs,
        activeTabId: newTab.id,
        recentFiles: nextRecent,
      })
    },

    newBlankDocument: () => {
      const newTab: TabDoc = {
        id: makeTabId(),
        path: null,
        title: '未命名文档',
        savedContent: '',
        content: '# 未命名文档\n\n',
        eol: '\n',
        mode: 'edit',
        editTargetLine: 3,
        readTargetLine: null,
        scrollTop: 0,
        updatedAt: Date.now(),
      }
      set((state) => ({
        tabs: [...state.tabs, newTab],
        activeTabId: newTab.id,
      }))
    },

    closeTab: (id) => {
      const { tabs, activeTabId } = get()
      const idx = tabs.findIndex((t) => t.id === id)
      if (idx === -1) return
      tabScrollCache.delete(id)
      const nextTabs = tabs.filter((t) => t.id !== id)
      if (nextTabs.length === 0) {
        const welcome = createWelcomeTab()
        set({ tabs: [welcome], activeTabId: welcome.id })
        return
      }
      let nextActive = activeTabId
      if (activeTabId === id) {
        nextActive = nextTabs[Math.min(idx, nextTabs.length - 1)].id
      }
      set({ tabs: nextTabs, activeTabId: nextActive })
    },

    setActiveTab: (id) => set({ activeTabId: id }),

    updateContent: (id, content) =>
      set((state) => ({
        tabs: state.tabs.map((t) => (t.id === id ? { ...t, content } : t)),
      })),

    markSaved: (id, content, newPath, newName) =>
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === id
            ? {
                ...t,
                savedContent: content,
                content,
                path: newPath ?? t.path,
                title: newName ? normalizeTitle(newName) : t.title,
                isWelcome: false,
                updatedAt: Date.now(),
              }
            : t,
        ),
      })),

    applyExternalChange: (path, content) => {
      const { tabs, showToast } = get()
      const target = tabs.find((t) => t.path?.toLowerCase() === path.toLowerCase())
      if (!target) return
      const isDirty = target.content !== target.savedContent
      if (isDirty) {
        showToast(`「${target.title}」在外部被修改，因存在未保存更改已保留本地内容`, 'warn')
        return
      }
      if (target.content === content) return
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === target.id
            ? { ...t, savedContent: content, content, eol: detectEol(content), updatedAt: Date.now() }
            : t,
        ),
      }))
      showToast(`已热更新「${target.title}」`, 'info')
    },

    setMode: (id, mode, targetLine = null) =>
      set((state) => ({
        tabs: state.tabs.map((t) =>
          t.id === id
            ? {
                ...t,
                mode,
                editTargetLine: mode === 'edit' ? (targetLine ?? null) : null,
                readTargetLine: mode === 'read' ? (targetLine ?? null) : null,
              }
            : t,
        ),
      })),

    clearReadTargetLine: (id) =>
      set((state) => ({
        tabs: state.tabs.map((t) => (t.id === id ? { ...t, readTargetLine: null } : t)),
      })),

    setScrollTop: (id, scrollTop) => {
      tabScrollCache.set(id, scrollTop)
      const tab = get().tabs.find((t) => t.id === id)
      if (tab?.path) saveScrollPosition(tab.path, scrollTop)
    },

    updateSettings: (partial) => {
      const next = { ...get().settings, ...partial }
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      set({ settings: next })
    },

    setLeftPanel: (panel) =>
      set({ leftPanel: panel, ...(panel !== 'none' ? { settingsOpen: false } : {}) }),

    toggleLeftPanel: (panel) =>
      set((state) => {
        const next = state.leftPanel === panel ? 'none' : panel
        return { leftPanel: next, ...(next !== 'none' ? { settingsOpen: false } : {}) }
      }),

    setFolderScan: (scan) =>
      set(
        scan
          ? {
              folderRootPath: scan.rootPath,
              folderRootName: scan.rootName,
              folderTree: scan.tree,
              folderTruncated: scan.truncated,
            }
          : {
              folderRootPath: null,
              folderRootName: null,
              folderTree: [],
              folderTruncated: false,
            },
      ),

    setSearchOpen: (open) => set({ searchOpen: open }),
    setSettingsOpen: (open) => set({ settingsOpen: open, ...(open ? { leftPanel: 'none' } : {}) }),

    showToast: (message, tone = 'info') => {
      if (toastTimer) window.clearTimeout(toastTimer)
      set({ toast: { message, tone } })
      toastTimer = window.setTimeout(() => {
        set({ toast: null })
        toastTimer = null
      }, 2600)
    },

    clearToast: () => set({ toast: null }),

    clearRecent: () => {
      try {
        localStorage.removeItem(RECENT_KEY)
      } catch {
        // ignore
      }
      set({ recentFiles: [] })
    },
  }
})
