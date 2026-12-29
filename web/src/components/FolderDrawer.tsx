import { useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { desktopBridge } from '../core/bridge'
import type { FolderNode } from '../types'

function filterTree(nodes: FolderNode[], query: string): FolderNode[] {
  const q = query.trim().toLowerCase()
  if (!q) return nodes
  const out: FolderNode[] = []
  for (const node of nodes) {
    if (node.isDir) {
      const children = filterTree(node.children ?? [], q)
      if (children.length > 0 || node.name.toLowerCase().includes(q)) {
        out.push({ ...node, children })
      }
    } else if (node.name.toLowerCase().includes(q)) {
      out.push(node)
    }
  }
  return out
}

function TreeBranch({
  node,
  depth,
  activePath,
  forceExpand,
  onSelectFile,
}: {
  node: FolderNode
  depth: number
  activePath: string | null
  forceExpand: boolean
  onSelectFile: (path: string) => void
}) {
  const [expanded, setExpanded] = useState(depth < 1)
  const isOpen = forceExpand || expanded

  if (node.isDir) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[12.5px] transition-colors hover:bg-[var(--ml-bg-hover)]"
          style={{ paddingLeft: `${8 + depth * 12}px`, color: 'var(--ml-text-heading)' }}
          title={node.path}
        >
          <span className="shrink-0 opacity-65">
            {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </span>
          <Folder size={13} className="shrink-0 opacity-75" style={{ color: 'var(--ml-accent)' }} />
          <span className="truncate font-medium">{node.name}</span>
        </button>
        {isOpen && node.children && (
          <div>
            {node.children.map((child) => (
              <TreeBranch
                key={child.path}
                node={child}
                depth={depth + 1}
                activePath={activePath}
                forceExpand={forceExpand}
                onSelectFile={onSelectFile}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  const isActive = Boolean(activePath && activePath.toLowerCase() === node.path.toLowerCase())
  return (
    <button
      type="button"
      onClick={() => onSelectFile(node.path)}
      className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[12.5px] transition-colors hover:bg-[var(--ml-bg-hover)]"
      style={{
        paddingLeft: `${22 + depth * 12}px`,
        background: isActive ? 'var(--ml-accent-soft)' : 'transparent',
        color: isActive ? 'var(--ml-accent)' : 'var(--ml-text-secondary)',
        fontWeight: isActive ? 600 : 400,
      }}
      title={node.path}
    >
      <FileText size={13} className="shrink-0 opacity-70" />
      <span className="truncate">{node.name}</span>
    </button>
  )
}

export function FolderDrawer({
  open,
  rootName,
  rootPath,
  tree,
  truncated,
  activeFilePath,
  onPickFolder,
  onBrowseCurrentDir,
  onRefresh,
  onSelectFile,
  onClose,
}: {
  open: boolean
  rootName: string | null
  rootPath: string | null
  tree: FolderNode[]
  truncated: boolean
  activeFilePath: string | null
  onPickFolder: () => void
  onBrowseCurrentDir: () => void
  onRefresh: () => void
  onSelectFile: (path: string) => void
  onClose: () => void
}) {
  const [filter, setFilter] = useState('')
  const visibleTree = useMemo(() => filterTree(tree, filter), [tree, filter])

  if (!open) return null

  return (
    <aside
      data-no-print
      className="ml-animate-in fixed bottom-6 left-4 top-[54px] z-30 flex w-[264px] flex-col rounded-2xl border backdrop-blur-xl"
      style={{
        background: 'var(--ml-bg-surface)',
        borderColor: 'var(--ml-border)',
        boxShadow: 'var(--ml-shadow)',
      }}
    >
      <div
        className="flex items-center justify-between gap-1 border-b px-3.5 py-2.5"
        style={{ borderColor: 'var(--ml-border)' }}
      >
        <span
          className="truncate text-xs font-semibold tracking-wide"
          style={{ color: 'var(--ml-text-heading)' }}
          title={rootPath ?? '文件夹浏览'}
        >
          {rootName ?? '文件夹浏览'}
        </span>

        <div className="flex shrink-0 items-center gap-0.5">
          {desktopBridge && (
            <button
              type="button"
              onClick={onPickFolder}
              className="rounded-md p-1 transition-colors hover:bg-[var(--ml-bg-hover)]"
              style={{ color: 'var(--ml-text-secondary)' }}
              title="选择文件夹"
            >
              <FolderOpen size={13} />
            </button>
          )}
          {desktopBridge && rootPath && (
            <button
              type="button"
              onClick={onRefresh}
              className="rounded-md p-1 transition-colors hover:bg-[var(--ml-bg-hover)]"
              style={{ color: 'var(--ml-text-secondary)' }}
              title="刷新目录树"
            >
              <RefreshCw size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 transition-colors hover:bg-[var(--ml-bg-hover)]"
            style={{ color: 'var(--ml-text-muted)' }}
            title="收起文件夹 (Ctrl+Shift+E)"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {rootPath && (
        <div
          className="flex items-center gap-1.5 border-b px-3 py-1.5"
          style={{ borderColor: 'var(--ml-border)' }}
        >
          <Search size={12} style={{ color: 'var(--ml-text-muted)' }} />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="筛选文件名…"
            className="w-full bg-transparent text-xs outline-none"
            style={{ color: 'var(--ml-text)' }}
          />
          {filter && (
            <button
              type="button"
              onClick={() => setFilter('')}
              className="opacity-60 hover:opacity-100"
              style={{ color: 'var(--ml-text-muted)' }}
            >
              <X size={11} />
            </button>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-2 py-2">
        {!desktopBridge ? (
          <div className="px-3 py-8 text-center text-xs leading-relaxed" style={{ color: 'var(--ml-text-muted)' }}>
            本地文件夹树浏览需在 Windows 桌面版中使用。
          </div>
        ) : !rootPath ? (
          <div className="flex flex-col items-center gap-2.5 px-3 py-8 text-center">
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ml-text-muted)' }}>
              打开本地文件夹以按目录树浏览多篇 Markdown 文档
            </p>
            <button
              type="button"
              onClick={onPickFolder}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
              style={{ background: 'var(--ml-accent)' }}
            >
              选择文件夹
            </button>
            {activeFilePath && (
              <button
                type="button"
                onClick={onBrowseCurrentDir}
                className="rounded-lg border px-3 py-1.5 text-xs transition-colors hover:bg-[var(--ml-bg-hover)]"
                style={{ borderColor: 'var(--ml-border)', color: 'var(--ml-text-secondary)' }}
              >
                浏览当前文件所在目录
              </button>
            )}
          </div>
        ) : visibleTree.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs" style={{ color: 'var(--ml-text-muted)' }}>
            {filter ? '没有匹配的 Markdown 文件' : '该目录下未找到 Markdown 文件'}
          </div>
        ) : (
          <div className="space-y-0.5">
            {visibleTree.map((node) => (
              <TreeBranch
                key={node.path}
                node={node}
                depth={0}
                activePath={activeFilePath}
                forceExpand={filter.trim().length > 0}
                onSelectFile={onSelectFile}
              />
            ))}
            {truncated && (
              <div className="px-2 pt-2 text-[11px]" style={{ color: 'var(--ml-text-muted)' }}>
                仅展示前 600 个文档条目
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}
