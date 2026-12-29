import { useEffect, useRef } from 'react'
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react'

export function SearchBar({
  open,
  query,
  matchCount,
  activeIndex,
  onChange,
  onPrev,
  onNext,
  onClose,
}: {
  open: boolean
  query: string
  matchCount: number
  activeIndex: number
  onChange: (q: string) => void
  onPrev: () => void
  onNext: () => void
  onClose: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      window.setTimeout(() => {
        inputRef.current?.focus()
        inputRef.current?.select()
      }, 20)
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="ml-animate-in fixed right-5 top-[54px] z-40 flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 backdrop-blur-xl"
      style={{
        background: 'var(--ml-bg-surface)',
        borderColor: 'var(--ml-border-strong)',
        boxShadow: 'var(--ml-shadow)',
      }}
    >
      <Search size={14} style={{ color: 'var(--ml-text-muted)' }} />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            onClose()
          } else if (e.key === 'Enter') {
            e.preventDefault()
            if (e.shiftKey) onPrev()
            else onNext()
          }
        }}
        placeholder="在当前文档中查找…"
        className="w-[180px] bg-transparent text-[13px] outline-none"
        style={{ color: 'var(--ml-text)' }}
      />
      <span
        className="min-w-[44px] text-center font-mono text-[11px]"
        style={{ color: 'var(--ml-text-muted)' }}
      >
        {query ? (matchCount > 0 ? `${activeIndex + 1}/${matchCount}` : '0/0') : ''}
      </span>
      <button
        type="button"
        onClick={onPrev}
        disabled={matchCount === 0}
        className="rounded p-1 hover:bg-[var(--ml-bg-hover)] disabled:opacity-35"
        style={{ color: 'var(--ml-text-secondary)' }}
        title="上一个 (Shift+Enter)"
      >
        <ChevronUp size={14} />
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={matchCount === 0}
        className="rounded p-1 hover:bg-[var(--ml-bg-hover)] disabled:opacity-35"
        style={{ color: 'var(--ml-text-secondary)' }}
        title="下一个 (Enter)"
      >
        <ChevronDown size={14} />
      </button>
      <button
        type="button"
        onClick={onClose}
        className="rounded p-1 hover:bg-[var(--ml-bg-hover)]"
        style={{ color: 'var(--ml-text-secondary)' }}
        title="关闭 (Esc)"
      >
        <X size={14} />
      </button>
    </div>
  )
}
