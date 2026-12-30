export type ThemeId = 'paper' | 'pure' | 'dusk' | 'oled'
export type FontId = 'sans' | 'serif' | 'kai' | 'mono'
export type WidthId = 'compact' | 'standard' | 'wide' | 'full'
export type LeftPanelMode = 'none' | 'toc' | 'folder'

export interface ReaderSettings {
  theme: ThemeId
  font: FontId
  fontSize: number
  lineHeight: number
  width: WidthId
  autoHideChrome: boolean
  showFrontmatter: boolean
  focusMode: boolean
  cjkSpacing: boolean
}

export interface TabDoc {
  id: string
  /** Full filesystem path on desktop host, or null for welcome/web-picked docs */
  path: string | null
  title: string
  /** Original content as loaded/last saved */
  savedContent: string
  /** Current buffer content */
  content: string
  /** Preserve original line ending when saving */
  eol: '\r\n' | '\n'
  /** Optional browser FileSystemFileHandle for web save-back */
  webHandle?: FileSystemFileHandle | null
  isWelcome?: boolean
  /** Read mode by default; edit is auxiliary */
  mode: 'read' | 'edit'
  /** Target source line when jumping from read -> edit */
  editTargetLine: number | null
  /** Target source line when returning from edit -> read */
  readTargetLine: number | null
  /** Last known scrollTop in read mode */
  scrollTop: number
  /** Last external update timestamp */
  updatedAt: number
}

export interface TocItem {
  id: string
  text: string
  level: number
  line: number
}

export interface FrontmatterEntry {
  key: string
  value: string
}

export interface RecentFile {
  path: string
  title: string
  lastOpened: number
}

export interface FolderNode {
  name: string
  path: string
  isDir: boolean
  children?: FolderNode[]
}

export interface FolderScanResult {
  rootPath: string
  rootName: string
  tree: FolderNode[]
  truncated: boolean
}

export interface FolderSearchLineMatch {
  line: number
  preview: string
  matchStart: number
  matchLength: number
}

export interface FolderSearchFileHit {
  path: string
  name: string
  relativePath: string
  matches: FolderSearchLineMatch[]
}

export interface FolderSearchResult {
  rootPath: string
  query: string
  files: FolderSearchFileHit[]
  totalMatches: number
  truncated: boolean
}

export type SnapPreset = 'left' | 'right' | 'center' | 'maximize'
export type ResizeEdge =
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'

export interface UpdateCheckResult {
  hasUpdate: boolean
  currentVersion: string
  latestVersion: string
  url: string
}

export interface WindowsIntegrationStatus {
  fileAssociation: boolean
  contextMenu: boolean
  exePath: string
}

export interface DesktopBridge {
  isDesktop: true
  openFileDialog: () => Promise<{ path: string; name: string; content: string } | null>
  openFolderDialog: () => Promise<FolderScanResult | null>
  listFolder: (path: string) => Promise<FolderScanResult | null>
  searchFolder: (rootPath: string, query: string) => Promise<FolderSearchResult>
  watchFolder: (rootPath: string) => Promise<void>
  unwatchFolder: () => Promise<void>
  readFile: (path: string) => Promise<{ path: string; name: string; content: string } | null>
  saveFile: (path: string, content: string) => Promise<boolean>
  saveFileAs: (suggestedName: string, content: string) => Promise<{ path: string; name: string } | null>
  exportPdf: (suggestedName: string) => Promise<{ ok: boolean; path: string } | null>
  checkForUpdate: () => Promise<UpdateCheckResult>
  openLogsFolder: () => Promise<void>
  getWindowsIntegrationStatus: () => Promise<WindowsIntegrationStatus>
  setWindowsIntegration: (opts: {
    fileAssociation?: boolean
    contextMenu?: boolean
  }) => Promise<WindowsIntegrationStatus>
  openExternal: (url: string) => Promise<void>
  resolveLocalAsset: (docPath: string, relativeSrc: string) => Promise<string | null>
  windowAction: (action: 'minimize' | 'maximize' | 'close') => Promise<void>
  windowDrag: () => Promise<void>
  windowResize: (edge: ResizeEdge) => Promise<void>
  snapWindow: (preset: SnapPreset) => Promise<void>
  setTitleBarTheme: (isDark: boolean, bgHex: string) => Promise<void>
  watchFile: (path: string) => Promise<void>
  unwatchFile: (path: string) => Promise<void>
  onFileChanged: (cb: (payload: { path: string; content: string }) => void) => () => void
  onFolderChanged: (cb: (scan: FolderScanResult) => void) => () => void
  onOpenFiles: (cb: (files: Array<{ path: string; name: string; content: string }>) => void) => () => void
  onWindowStateChanged: (cb: (payload: { isMaximized: boolean }) => void) => () => void
}
