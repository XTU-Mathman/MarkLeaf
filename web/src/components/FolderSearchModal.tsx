import { useEffect, useMemo, useRef, useState } from 'react'
import { FileText, FolderOpen, Search, X } from 'lucide-react'
import { desktopBridge } from '../core/bridge'
import type { FolderSearchResult } from '../types'

interface FlatHit {
  path: string
  name: string
  relativePath: string
  line: number
  preview: string
  matchStart: number
  matchLength: number
}

export function FolderSearchModal({
  open,
  rootPath,
  rootName,
  onPickFolder,
  onSelectMatch,
  onClose,
}: {
  open: boolean
  rootPath: string | null
  rootName: string | null
  onPickFolder: () => void
  onSelectMatch: (filePath: string, line: number) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<FolderSearchResult | null>(null)
  const [activeIdx, setActiveIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const seqRef = useRef(0)

  useEffect(() => {
    if (open) {
      setActiveIdx(0)
      window.setTimeout(() => {
        inputRef.current?.focus()
        inputRef.current?.select()
      }, 20)
    }
  }, [open])

  useEffect(() => {
    if (!open || !desktopBridge || !rootPath) return
    const trimmed = query.trim()
    if (!trimmed) {
      setResult(null)
      setLoading(false)
      return
    }

    const seq = ++seqRef.current
    setLoading(true)
    const timer = window.setTimeout(() => {
      void desktopBridge
        ?.searchFolder(rootPath, trimmed)
        .then((res) => {
          if (seq !== seqRef.current) return
          setResult(res)
          setActiveIdx(0)
          setLoading(false)
        })
        .catch(() => {
          if (seq === seqRef.current) setLoading(false)
        })
    }, 180)

    return () => window.clearTimeout(timer)
  }, [open, query, rootPath])

  const flatHits = useMemo<FlatHit[]>(() => {
    if (!result) return []
    const items: FlatHit[] = []
    for (const file of result.files) {
      for (const m of file.matches) {
        items.push({
          path: file.path,
          name: file.name,
          relativePath: file.relativePath,
          line: m.line,
          preview: m.preview,
          matchStart: m.matchStart,
          matchLength: m.matchLength,
        })
      }
    }
    return items
  }, [result])

  useEffect(() => {
    if (!open) return
    const el = listRef.current?.querySelector<HTMLElement>(`[data-hit-idx="${activeIdx}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [activeIdx, open])

  if (!open) return null

  return (
    <div
      data-no-print
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[11vh] backdrop-blur-[2px]"
      style={{ background: 'rgba(15, 14, 12, 0.28)' }}
      onMouseDown={onClose}
    >
      <div
        className="ml-animate-in flex max-h-[70vh] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl border backdrop-blur-2xl"
        style={{
          background: 'var(--ml-bg-surface)',
          borderColor: 'var(--ml-border-strong)',
          boxShadow: 'var(--ml-shadow)',
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header input */}
        <div
          className="flex items-center gap-2.5 border-b px-4 py-3"
          style={{ borderColor: 'var(--ml-border)' }}
        >
          <Search size={16} style={{ color: 'var(--ml-accent)' }} />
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
                setActiveIdx((i) => (flatHits.length ? (i + 1) % flatHits.length : 0))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIdx((i) =>
                  flatHits.length ? (i - 1 + flatHits.length) % flatHits.length : 0,
                )
              } else if (e.key === 'Enter' && flatHits[activeIdx]) {
                e.preventDefault()
                const hit = flatHits[activeIdx]
                onSelectMatch(hit.path, hit.line)
                onClose()
              }
            }}
            placeholder={
              rootName ? `在文件夹「${rootName}」中全文搜索…` : '先选择一个本地文件夹以启用跨文件搜索…'
            }
            disabled={!desktopBridge || !rootPath}
            className="flex-1 bg-transparent text-[14px] outline-none disabled:opacity-50"
            style={{ color: 'var(--ml-text-heading)' }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded p-1 hover:bg-[var(--ml-bg-hover)]"
              style={{ color: 'var(--ml-text-muted)' }}
            >
              <X size={13} />
            </button>
          )}
          <kbd
            className="rounded border px-1.5 py-0.5 font-mono text-[10px]"
            style={{ borderColor: 'var(--ml-border)', color: 'var(--ml-text-muted)' }}
          >
            Esc
          </kbd>
        </div>

        {/* Body */}
        <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-2.5">
          {!desktopBridge ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--ml-text-muted)' }}>
              跨文件全文搜索需在 Windows 桌面版中使用
            </div>
          ) : !rootPath ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <p className="text-xs" style={{ color: 'var(--ml-text-muted)' }}>
                尚未指定要搜索的本地文件夹
              </p>
              <button
                type="button"
                onClick={onPickFolder}
                className="flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium text-white"
                style={{ background: 'var(--ml-accent)' }}
              >
                <FolderOpen size={13} /> 选择文件夹
              </button>
            </div>
          ) : !query.trim() ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--ml-text-muted)' }}>
              输入关键词以在「{rootName}」下所有 Markdown 文档中检索
            </div>
          ) : loading ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--ml-text-muted)' }}>
              正在搜索…
            </div>
          ) : !result || result.files.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--ml-text-muted)' }}>
              未在「{rootName}」中找到包含 “{query.trim()}” 的文档
            </div>
          ) : (
            <div className="space-y-3">
              {(() => {
                let runningIdx = 0
                return result.files.map((file) => (
                  <div key={file.path}>
                    <div
                      className="mb-1 flex items-center gap-1.5 px-2 text-[11.5px] font-semibold"
                      style={{ color: 'var(--ml-text-heading)' }}
                    >
                      <FileText size={12} style={{ color: 'var(--ml-accent)' }} />
                      <span className="truncate">{file.relativePath}</span>
                      <span className="ml-auto font-mono text-[10.5px] font-normal opacity-60">
                        {file.matches.length} 处
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {file.matches.map((m) => {
                        const myIdx = runningIdx++
                        const active = myIdx === activeIdx
                        const before = m.preview.slice(0, m.matchStart)
                        const hitText = m.preview.slice(m.matchStart, m.matchStart + m.matchLength)
                        const after = m.preview.slice(m.matchStart + m.matchLength)
                        return (
                          <button
                            key={`${file.path}:${m.line}:${myIdx}`}
                            data-hit-idx={myIdx}
                            type="button"
                            onMouseEnter={() => setActiveIdx(myIdx)}
                            onClick={() => {
                              onSelectMatch(file.path, m.line)
                              onClose()
                            }}
                            className="flex w-full items-baseline gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-colors"
                            style={{
                              background: active ? 'var(--ml-accent-soft)' : 'transparent',
                              color: active ? 'var(--ml-text-heading)' : 'var(--ml-text-secondary)',
                            }}
                          >
                            <span
                              className="w-8 shrink-0 text-right font-mono text-[11px]"
                              style={{ color: 'var(--ml-text-muted)' }}
                            >
                              :{m.line}
                            </span>
                            <span className="min-w-0 flex-1 truncate">
                              {before}
                              <mark className="ml-search-hit">{hitText}</mark>
                              {after}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))
              })()}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between border-t px-4 py-2 text-[11px]"
          style={{ borderColor: 'var(--ml-border)', color: 'var(--ml-text-muted)' }}
        >
          <span>
            {result
              ? `共 ${result.files.length} 个文件、${result.totalMatches} 处匹配${result.truncated ? '（已截断）' : ''}`
              : '↑↓ 选择 · Enter 打开并定位到行'}
          </span>
          {desktopBridge && rootPath && (
            <button
              type="button"
              onClick={onPickFolder}
              className="hover:underline"
              style={{ color: 'var(--ml-accent)' }}
            >
              切换文件夹
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
