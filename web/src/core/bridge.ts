import type {
  DesktopBridge,
  FolderScanResult,
  FolderSearchResult,
  ResizeEdge,
  SnapPreset,
  UpdateCheckResult,
  WindowsIntegrationStatus,
} from '../types'

interface RawWebViewBridge {
  invoke: (method: string, args?: Record<string, unknown>) => Promise<unknown>
  on: (event: string, cb: (payload: unknown) => void) => () => void
}

declare global {
  interface Window {
    __MARKLEAF_HOST__?: RawWebViewBridge
    chrome?: {
      webview?: {
        postMessage: (msg: string) => void
        addEventListener: (event: string, handler: (ev: { data: unknown }) => void) => void
        removeEventListener: (event: string, handler: (ev: { data: unknown }) => void) => void
      }
    }
  }
}

/**
 * Unified RPC bridge over WebView2 postMessage.
 * When running in a regular browser (dev/preview), returns null and the app
 * cleanly falls back to browser File APIs + drag & drop.
 */
function createWebView2Bridge(): DesktopBridge | null {
  const webview = window.chrome?.webview
  if (!webview) return null

  let nextId = 1
  const pending = new Map<
    number,
    { resolve: (v: unknown) => void; reject: (e: Error) => void }
  >()
  const listeners = new Map<string, Set<(payload: unknown) => void>>()

  webview.addEventListener('message', (event) => {
    let msg: Record<string, unknown> | null = null
    if (typeof event.data === 'string') {
      try {
        msg = JSON.parse(event.data) as Record<string, unknown>
      } catch {
        return
      }
    } else if (event.data && typeof event.data === 'object') {
      msg = event.data as Record<string, unknown>
    }
    if (!msg) return

    if (typeof msg.id === 'number' && pending.has(msg.id)) {
      const entry = pending.get(msg.id)!
      pending.delete(msg.id)
      if (msg.error) {
        entry.reject(new Error(String(msg.error)))
      } else {
        entry.resolve(msg.result)
      }
      return
    }

    if (typeof msg.event === 'string') {
      const cbs = listeners.get(msg.event)
      if (cbs) {
        for (const cb of cbs) cb(msg.payload)
      }
    }
  })

  function invoke<T>(method: string, args: Record<string, unknown> = {}): Promise<T> {
    return new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, {
        resolve: (v) => resolve(v as T),
        reject,
      })
      webview!.postMessage(JSON.stringify({ id, method, args }))
    })
  }

  function on(event: string, cb: (payload: unknown) => void): () => void {
    let set = listeners.get(event)
    if (!set) {
      set = new Set()
      listeners.set(event, set)
    }
    set.add(cb)
    return () => {
      set!.delete(cb)
    }
  }

  return {
    isDesktop: true,
    openFileDialog: () =>
      invoke<{ path: string; name: string; content: string } | null>('openFileDialog'),
    openFolderDialog: () => invoke<FolderScanResult | null>('openFolderDialog'),
    listFolder: (path) => invoke<FolderScanResult | null>('listFolder', { path }),
    searchFolder: (rootPath, query) =>
      invoke<FolderSearchResult>('searchFolder', { rootPath, query }),
    watchFolder: (rootPath) => invoke<void>('watchFolder', { rootPath }),
    unwatchFolder: () => invoke<void>('unwatchFolder'),
    readFile: (path) =>
      invoke<{ path: string; name: string; content: string } | null>('readFile', { path }),
    saveFile: (path, content) => invoke<boolean>('saveFile', { path, content }),
    saveFileAs: (suggestedName, content) =>
      invoke<{ path: string; name: string } | null>('saveFileAs', { suggestedName, content }),
    exportPdf: (suggestedName) =>
      invoke<{ ok: boolean; path: string } | null>('exportPdf', { suggestedName }),
    checkForUpdate: () => invoke<UpdateCheckResult>('checkForUpdate'),
    openLogsFolder: () => invoke<void>('openLogsFolder'),
    getWindowsIntegrationStatus: () =>
      invoke<WindowsIntegrationStatus>('getWindowsIntegrationStatus'),
    setWindowsIntegration: (opts) =>
      invoke<WindowsIntegrationStatus>('setWindowsIntegration', opts),
    openExternal: (url) => invoke<void>('openExternal', { url }),
    resolveLocalAsset: (docPath, relativeSrc) =>
      invoke<string | null>('resolveLocalAsset', { docPath, relativeSrc }),
    windowAction: (action) => invoke<void>('windowAction', { action }),
    windowDrag: () => invoke<void>('windowDrag'),
    windowResize: (edge: ResizeEdge) => invoke<void>('windowResize', { edge }),
    snapWindow: (preset: SnapPreset) => invoke<void>('snapWindow', { preset }),
    setTitleBarTheme: (isDark, bgHex) => invoke<void>('setTitleBarTheme', { isDark, bgHex }),
    watchFile: (path) => invoke<void>('watchFile', { path }),
    unwatchFile: (path) => invoke<void>('unwatchFile', { path }),
    onFileChanged: (cb) =>
      on('fileChanged', (payload) => cb(payload as { path: string; content: string })),
    onFolderChanged: (cb) =>
      on('folderChanged', (payload) => cb(payload as FolderScanResult)),
    onOpenFiles: (cb) =>
      on('openFiles', (payload) =>
        cb(payload as Array<{ path: string; name: string; content: string }>),
      ),
    onWindowStateChanged: (cb) =>
      on('windowStateChanged', (payload) => cb(payload as { isMaximized: boolean })),
  }
}

export const desktopBridge: DesktopBridge | null = createWebView2Bridge()
