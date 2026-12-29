import { Copy, Eraser, Highlighter, PencilLine } from 'lucide-react'

export interface SelectionState {
  text: string
  line: number
  isMarked: boolean
  top: number
  left: number
}

export function SelectionPopover({
  selection,
  onToggleHighlight,
  onCopy,
  onEditLine,
}: {
  selection: SelectionState | null
  onToggleHighlight: () => void
  onCopy: () => void
  onEditLine: () => void
}) {
  if (!selection) return null

  return (
    <div
      data-no-print
      onMouseDown={(e) => {
        // Keep browser text selection alive while clicking toolbar buttons
        e.preventDefault()
        e.stopPropagation()
      }}
      className="ml-animate-in fixed z-50 flex -translate-x-1/2 -translate-y-full items-center gap-0.5 rounded-xl border px-1.5 py-1 backdrop-blur-xl"
      style={{
        top: `${selection.top}px`,
        left: `${selection.left}px`,
        background: 'var(--ml-bg-surface)',
        borderColor: 'var(--ml-border-strong)',
        boxShadow: 'var(--ml-shadow)',
      }}
    >
      <button
        type="button"
        onClick={onToggleHighlight}
        className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium transition-colors hover:bg-[var(--ml-bg-hover)]"
        style={{ color: 'var(--ml-accent)' }}
        title={selection.isMarked ? '取消荧光笔高亮' : '荧光笔高亮并写入原文件'}
      >
        {selection.isMarked ? <Eraser size={13} /> : <Highlighter size={13} />}
        <span>{selection.isMarked ? '取消高亮' : '高亮'}</span>
      </button>

      <div className="h-3.5 w-px" style={{ background: 'var(--ml-border)' }} />

      <button
        type="button"
        onClick={onCopy}
        className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] transition-colors hover:bg-[var(--ml-bg-hover)]"
        style={{ color: 'var(--ml-text-secondary)' }}
        title="复制选中文本"
      >
        <Copy size={12.5} />
        <span>复制</span>
      </button>

      <button
        type="button"
        onClick={onEditLine}
        className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] transition-colors hover:bg-[var(--ml-bg-hover)]"
        style={{ color: 'var(--ml-text-secondary)' }}
        title="定位到源码行编辑此段"
      >
        <PencilLine size={12.5} />
        <span>编辑</span>
      </button>
    </div>
  )
}
