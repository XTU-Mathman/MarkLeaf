import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toJsxRuntime, type Components } from 'hast-util-to-jsx-runtime'
import { Fragment, jsx, jsxs } from 'react/jsx-runtime'
import type { Element, Root, Text } from 'hast'
import { Clock, FileText } from 'lucide-react'
import { desktopBridge } from '../core/bridge'
import { useAppStore } from '../stores/appStore'
import type { FrontmatterEntry, TabDoc, TocItem } from '../types'
import { CodeBlock } from './CodeBlock'
import type { LightboxContent } from './Lightbox'
import { SelectionPopover, type SelectionState } from './SelectionPopover'

function getRawText(node: unknown): string {
  if (!node || typeof node !== 'object') return ''
  const n = node as { type?: string; value?: string; children?: unknown[] }
  if (n.type === 'text') return n.value ?? ''
  if (Array.isArray(n.children)) return n.children.map(getRawText).join('')
  return ''
}

function getCodeLanguage(preNode: Element): string {
  const first = preNode.children?.[0]
  if (!first || first.type !== 'element' || first.tagName !== 'code') return ''
  const cls = first.properties?.className
  const classes = Array.isArray(cls) ? cls.map(String) : []
  for (const c of classes) {
    if (c.startsWith('language-')) return c.replace('language-', '')
  }
  return ''
}

function DocImage({
  src,
  alt,
  docPath,
  onZoom,
}: {
  src?: string
  alt?: string
  docPath: string | null
  onZoom: (content: LightboxContent) => void
}) {
  const [resolved, setResolved] = useState<string>(src ?? '')

  useEffect(() => {
    if (!src) {
      setResolved('')
      return
    }
    const isRemote = /^(https?:|data:|blob:)/i.test(src)
    if (isRemote || !docPath || !desktopBridge) {
      setResolved(src)
      return
    }
    let cancelled = false
    void desktopBridge.resolveLocalAsset(docPath, src).then((url) => {
      if (!cancelled && url) setResolved(url)
    })
    return () => {
      cancelled = true
    }
  }, [src, docPath])

  if (!resolved) return null
  return (
    <img
      src={resolved}
      alt={alt ?? ''}
      loading="lazy"
      onClick={() => onZoom({ kind: 'image', src: resolved, alt: alt ?? '' })}
    />
  )
}

function applySearchHighlight(root: HTMLElement, query: string): HTMLElement[] {
  const existing = root.querySelectorAll('mark.ml-search-hit')
  existing.forEach((mark) => {
    const parent = mark.parentNode
    if (!parent) return
    parent.replaceChild(document.createTextNode(mark.textContent ?? ''), mark)
    parent.normalize()
  })

  const trimmed = query.trim()
  if (!trimmed) return []

  const lower = trimmed.toLowerCase()
  const hits: HTMLElement[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement
      if (!parent) return NodeFilter.FILTER_REJECT
      const tag = parent.tagName
      if (tag === 'SCRIPT' || tag === 'STYLE' || parent.closest('.katex') || parent.closest('.ml-mermaid-card')) {
        return NodeFilter.FILTER_REJECT
      }
      if (!node.nodeValue || !node.nodeValue.toLowerCase().includes(lower)) {
        return NodeFilter.FILTER_REJECT
      }
      return NodeFilter.FILTER_ACCEPT
    },
  })

  const nodesToProcess: Text[] = []
  let current = walker.nextNode()
  while (current) {
    nodesToProcess.push(current as unknown as Text)
    current = walker.nextNode()
  }

  for (const textNode of nodesToProcess) {
    const domNode = textNode as unknown as globalThis.Text
    const text = domNode.nodeValue ?? ''
    const textLower = text.toLowerCase()
    const frag = document.createDocumentFragment()
    let start = 0
    let idx = textLower.indexOf(lower, start)
    while (idx !== -1) {
      if (idx > start) {
        frag.appendChild(document.createTextNode(text.slice(start, idx)))
      }
      const mark = document.createElement('mark')
      mark.className = 'ml-search-hit'
      mark.textContent = text.slice(idx, idx + trimmed.length)
      frag.appendChild(mark)
      hits.push(mark)
      start = idx + trimmed.length
      idx = textLower.indexOf(lower, start)
    }
    if (start < text.length) {
      frag.appendChild(document.createTextNode(text.slice(start)))
    }
    domNode.parentNode?.replaceChild(frag, domNode)
  }

  return hits
}

export function ReaderView({
  tab,
  hast,
  toc,
  footnotes,
  leftPanelOpen,
  isCompiling,
  frontmatter,
  readingMinutes,
  charCount,
  searchQuery,
  searchActiveIndex,
  onSearchMatchesChange,
  onActiveHeadingChange,
  onProgressChange,
  onQuietChange,
  onDoubleClickEdit,
  onToggleTask,
  onToggleHighlight,
  onOpenRelativeMd,
  onZoom,
  scrollContainerRef,
}: {
  tab: TabDoc
  hast: Root
  toc: TocItem[]
  footnotes: Record<string, string>
  leftPanelOpen: boolean
  isCompiling: boolean
  frontmatter: FrontmatterEntry[]
  readingMinutes: number
  charCount: number
  searchQuery: string
  searchActiveIndex: number
  onSearchMatchesChange: (count: number) => void
  onActiveHeadingChange: (id: string | null) => void
  onProgressChange: (ratio: number) => void
  onQuietChange: (quiet: boolean) => void
  onDoubleClickEdit: (line: number | null) => void
  onToggleTask: (line: number, checked: boolean) => void
  onToggleHighlight: (line: number, text: string) => void
  onOpenRelativeMd: (relativeHref: string) => void
  onZoom: (content: LightboxContent) => void
  scrollContainerRef: React.RefObject<HTMLDivElement | null>
}) {
  const showFrontmatter = useAppStore((s) => s.settings.showFrontmatter)
  const focusMode = useAppStore((s) => s.settings.focusMode)
  const setScrollTop = useAppStore((s) => s.setScrollTop)
  const clearReadTargetLine = useAppStore((s) => s.clearReadTargetLine)
  const showToast = useAppStore((s) => s.showToast)

  const articleRef = useRef<HTMLElement>(null)
  const hitsRef = useRef<HTMLElement[]>([])
  const saveTimerRef = useRef<number | null>(null)
  const lastScrollTabRef = useRef<string | null>(null)

  const [selectionState, setSelectionState] = useState<SelectionState | null>(null)
  const [footnoteTip, setFootnoteTip] = useState<{
    label: string
    text: string
    top: number
    left: number
  } | null>(null)

  const clearSelectionPopover = useCallback(() => setSelectionState(null), [])

  const renderedContent = useMemo(() => {
    const components: Partial<Components> = {
      pre: (props: React.HTMLAttributes<HTMLPreElement> & { node?: Element }) => {
        const preNode = props.node
        const lang = preNode ? getCodeLanguage(preNode) : ''
        const rawCode = preNode ? getRawText(preNode) : ''
        return (
          <CodeBlock
            language={lang}
            rawCode={rawCode}
            onZoomSvg={(html, title) => onZoom({ kind: 'svg', html, title })}
          >
            {props.children}
          </CodeBlock>
        )
      },
      table: (props: React.TableHTMLAttributes<HTMLTableElement>) => (
        <div className="ml-table-wrap">
          <table {...props} />
        </div>
      ),
      img: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
        <DocImage src={props.src} alt={props.alt} docPath={tab.path} onZoom={onZoom} />
      ),
      input: (
        props: React.InputHTMLAttributes<HTMLInputElement> & {
          node?: Element
          'data-task-line'?: string
        },
      ) => {
        const taskLineRaw = props['data-task-line'] ?? props.node?.properties?.['data-task-line']
        const taskLine = taskLineRaw ? Number(taskLineRaw) : null
        if (props.type === 'checkbox' && taskLine && Number.isFinite(taskLine)) {
          return (
            <input
              type="checkbox"
              checked={Boolean(props.checked)}
              onChange={(e) => onToggleTask(taskLine, e.target.checked)}
              title="点击切换任务完成状态"
            />
          )
        }
        return <input {...props} readOnly />
      },
      a: (
        props: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
          'data-footnote-ref'?: string | boolean
        },
      ) => {
        const href = props.href ?? ''
        const isFootnoteRef = props['data-footnote-ref'] !== undefined
        const footnoteId = isFootnoteRef && href.startsWith('#') ? href.slice(1) : null
        const footnoteText = footnoteId ? footnotes[footnoteId] : undefined

        const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
          if (!href) return
          if (href.startsWith('#')) {
            e.preventDefault()
            const target = document.getElementById(href.slice(1))
            target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            return
          }
          if (/^(https?:|mailto:)/i.test(href)) {
            e.preventDefault()
            if (desktopBridge) {
              void desktopBridge.openExternal(href)
            } else {
              window.open(href, '_blank', 'noopener,noreferrer')
            }
            return
          }
          if (/\.(md|markdown|mdown|mkd|txt)(#.*)?$/i.test(href)) {
            e.preventDefault()
            onOpenRelativeMd(href)
          }
        }
        return (
          <a
            href={href}
            title={props.title}
            data-footnote-ref={props['data-footnote-ref']}
            onClick={handleClick}
            onMouseEnter={(e) => {
              if (!footnoteText) return
              const rect = e.currentTarget.getBoundingClientRect()
              setFootnoteTip({
                label: e.currentTarget.textContent ?? '注',
                text: footnoteText,
                top: Math.max(58, rect.top - 10),
                left: Math.min(window.innerWidth - 180, Math.max(180, rect.left + rect.width / 2)),
              })
            }}
            onMouseLeave={() => {
              if (footnoteText) setFootnoteTip(null)
            }}
          >
            {props.children}
          </a>
        )
      },
    }

    return toJsxRuntime(hast, {
      Fragment,
      jsx,
      jsxs,
      passNode: true,
      components,
    })
  }, [hast, tab.path, footnotes, onZoom, onToggleTask, onOpenRelativeMd])

  // Reverse anchor: jump smoothly to target line when returning from edit -> read or folder search
  useEffect(() => {
    const targetLine = tab.readTargetLine
    const article = articleRef.current
    if (!targetLine || !article || isCompiling) return

    const blocks = Array.from(article.querySelectorAll<HTMLElement>('[data-line]'))
    let best: HTMLElement | null = null
    let bestLine = -1
    for (const block of blocks) {
      const line = Number(block.dataset.line)
      if (!Number.isFinite(line)) continue
      if (line <= targetLine && line >= bestLine) {
        best = block
        bestLine = line
      }
    }
    if (!best && blocks.length > 0) best = blocks[0]

    if (best) {
      best.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'center' })
      best.classList.remove('ml-anchor-flash')
      void best.offsetWidth
      best.classList.add('ml-anchor-flash')
      const el = best
      window.setTimeout(() => el.classList.remove('ml-anchor-flash'), 1200)
    }

    lastScrollTabRef.current = tab.id
    clearReadTargetLine(tab.id)
  }, [tab.id, tab.readTargetLine, renderedContent, isCompiling, clearReadTargetLine])

  // Restore scroll position when switching tabs
  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el || tab.readTargetLine) return
    if (lastScrollTabRef.current !== tab.id) {
      el.scrollTop = tab.scrollTop
      lastScrollTabRef.current = tab.id
      onQuietChange(tab.scrollTop > 72)
    }
  }, [tab.id, tab.scrollTop, tab.readTargetLine, scrollContainerRef, onQuietChange])

  // Dismiss selection popover on outside click / key / tab switch
  useEffect(() => {
    setSelectionState(null)
    setFootnoteTip(null)
  }, [tab.id, tab.content])

  // Search highlight & scroll
  useEffect(() => {
    const article = articleRef.current
    if (!article) return
    const hits = applySearchHighlight(article, searchQuery)
    hitsRef.current = hits
    onSearchMatchesChange(hits.length)
  }, [searchQuery, renderedContent, onSearchMatchesChange])

  useEffect(() => {
    const hits = hitsRef.current
    hits.forEach((el, idx) => {
      if (idx === searchActiveIndex) {
        el.classList.add('is-active')
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else {
        el.classList.remove('is-active')
      }
    })
  }, [searchActiveIndex, searchQuery])

  const handleScroll = () => {
    setSelectionState(null)
    setFootnoteTip(null)
    const el = scrollContainerRef.current
    if (!el) return
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight)
    const ratio = el.scrollHeight <= el.clientHeight ? 0 : Math.min(1, el.scrollTop / maxScroll)
    onProgressChange(ratio)
    onQuietChange(el.scrollTop > 72)

    if (toc.length > 0) {
      let currentId: string | null = toc[0].id
      const containerTop = el.getBoundingClientRect().top
      for (const item of toc) {
        const headingEl = document.getElementById(item.id)
        if (!headingEl) continue
        const offset = headingEl.getBoundingClientRect().top - containerTop
        if (offset <= 110) {
          currentId = item.id
        } else {
          break
        }
      }
      onActiveHeadingChange(currentId)
    }

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      setScrollTop(tab.id, el.scrollTop)
    }, 180)
  }

  const handleMouseUp = () => {
    const article = articleRef.current
    if (!article) return
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      setSelectionState(null)
      return
    }

    const text = sel.toString().trim()
    if (text.length < 2 || text.length > 220 || text.includes('\n')) {
      setSelectionState(null)
      return
    }

    const range = sel.getRangeAt(0)
    const containerEl =
      range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
        ? (range.commonAncestorContainer as HTMLElement)
        : range.commonAncestorContainer.parentElement

    if (
      !containerEl ||
      !article.contains(containerEl) ||
      containerEl.closest('pre, code, .katex, .ml-mermaid-card, .ml-codeblock-header')
    ) {
      setSelectionState(null)
      return
    }

    const lineNode = containerEl.closest('[data-line]') as HTMLElement | null
    const lineNum = lineNode?.dataset.line ? Number(lineNode.dataset.line) : null
    if (!lineNum || !Number.isFinite(lineNum)) {
      setSelectionState(null)
      return
    }

    const rect = range.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) {
      setSelectionState(null)
      return
    }

    const isMarked = Boolean(containerEl.closest('mark:not(.ml-search-hit)'))
    setSelectionState({
      text,
      line: lineNum,
      isMarked,
      top: Math.max(54, rect.top - 8),
      left: Math.min(window.innerWidth - 130, Math.max(130, rect.left + rect.width / 2)),
    })
  }

  const handleArticleClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!focusMode) return
    const article = articleRef.current
    if (!article) return
    let node = e.target as HTMLElement | null
    while (node && node.parentElement !== article) {
      node = node.parentElement
    }
    article.querySelectorAll('.is-focus-block').forEach((el) => el.classList.remove('is-focus-block'))
    if (node && node.parentElement === article) {
      node.classList.add('is-focus-block')
    }
  }

  const handleDoubleClick = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement
    if (target.closest('a, button, img, .ml-mermaid-card, .ml-codeblock-header, input')) return
    setSelectionState(null)
    const lineNode = target.closest('[data-line]') as HTMLElement | null
    const lineNum = lineNode?.dataset.line ? Number(lineNode.dataset.line) : null
    onDoubleClickEdit(lineNum && Number.isFinite(lineNum) ? lineNum : null)
  }

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      onMouseDown={() => {
        if (selectionState) clearSelectionPopover()
      }}
      className={`ml-edit-hint-enabled h-full w-full overflow-y-auto px-6 pb-28 pt-[78px] transition-[padding-left] duration-200 ease-out ${
        focusMode ? 'ml-focus-mode' : ''
      }`}
      style={{
        paddingLeft: leftPanelOpen ? '296px' : undefined,
      }}
    >
      {isCompiling && (
        <div
          data-no-print
          className="fixed right-5 top-[54px] z-30 rounded-full border px-3 py-1 text-[11px] backdrop-blur-md"
          style={{
            background: 'var(--ml-bg-surface)',
            borderColor: 'var(--ml-border)',
            color: 'var(--ml-text-muted)',
          }}
        >
          正在后台解析长文档…
        </div>
      )}

      <div className="mx-auto w-full" style={{ maxWidth: 'calc(var(--ml-read-width) + 200px)' }}>
        {showFrontmatter && frontmatter.length > 0 && (
          <div
            className="mx-auto mb-8 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border px-4 py-3 text-xs"
            style={{
              maxWidth: 'var(--ml-read-width)',
              background: 'var(--ml-bg-elevated)',
              borderColor: 'var(--ml-border)',
              color: 'var(--ml-text-secondary)',
            }}
          >
            {frontmatter.map((entry) => (
              <div key={entry.key} className="flex items-center gap-1.5">
                <span className="font-mono text-[11px]" style={{ color: 'var(--ml-text-muted)' }}>
                  {entry.key}
                </span>
                <span className="font-medium" style={{ color: 'var(--ml-text)' }}>
                  {entry.value}
                </span>
              </div>
            ))}
          </div>
        )}

        <article
          ref={articleRef}
          onClick={handleArticleClick}
          onMouseUp={handleMouseUp}
          onDoubleClick={handleDoubleClick}
          className="ml-prose ml-animate-in"
        >
          {renderedContent}
        </article>

        <footer
          className="mx-auto mt-16 flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-xs"
          style={{
            maxWidth: 'var(--ml-read-width)',
            borderColor: 'var(--ml-border)',
            color: 'var(--ml-text-muted)',
          }}
        >
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <FileText size={13} />
              约 {charCount.toLocaleString()} 字
            </span>
            <span className="flex items-center gap-1.5">
              <Clock size={13} />
              预计阅读 {readingMinutes} 分钟
            </span>
          </div>
          <span className="opacity-80">划选文本可荧光笔高亮 · 双击段落或按 E 进入编辑</span>
        </footer>
      </div>

      {/* Floating text selection highlighter / copy / edit toolbar */}
      <SelectionPopover
        selection={selectionState}
        onToggleHighlight={() => {
          if (!selectionState) return
          onToggleHighlight(selectionState.line, selectionState.text)
          window.getSelection()?.removeAllRanges()
          setSelectionState(null)
        }}
        onCopy={() => {
          if (!selectionState) return
          void navigator.clipboard.writeText(selectionState.text).then(() => {
            showToast('已复制选中文本', 'success')
          })
          window.getSelection()?.removeAllRanges()
          setSelectionState(null)
        }}
        onEditLine={() => {
          if (!selectionState) return
          const targetLine = selectionState.line
          window.getSelection()?.removeAllRanges()
          setSelectionState(null)
          onDoubleClickEdit(targetLine)
        }}
      />

      {/* Footnote hover preview card */}
      {footnoteTip && (
        <div
          data-no-print
          className="ml-animate-in pointer-events-none fixed z-50 max-w-[340px] -translate-x-1/2 -translate-y-full rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed backdrop-blur-xl"
          style={{
            top: `${footnoteTip.top}px`,
            left: `${footnoteTip.left}px`,
            background: 'var(--ml-bg-surface)',
            borderColor: 'var(--ml-border-strong)',
            color: 'var(--ml-text)',
            boxShadow: 'var(--ml-shadow)',
          }}
        >
          <span
            className="mr-1.5 font-mono text-[11px] font-semibold"
            style={{ color: 'var(--ml-accent)' }}
          >
            [{footnoteTip.label}]
          </span>
          <span>{footnoteTip.text}</span>
        </div>
      )}
    </div>
  )
}
