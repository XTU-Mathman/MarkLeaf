import { X } from 'lucide-react'
import type { TocItem } from '../types'

export function TocDrawer({
  open,
  items,
  activeId,
  onSelect,
  onClose,
}: {
  open: boolean
  items: TocItem[]
  activeId: string | null
  onSelect: (id: string) => void
  onClose: () => void
}) {
  if (!open) return null

  const minLevel = items.length ? Math.min(...items.map((i) => i.level)) : 1

  return (
    <aside
      className="ml-animate-in fixed bottom-6 left-4 top-[54px] z-30 flex w-[264px] flex-col rounded-2xl border backdrop-blur-xl"
      style={{
        background: 'var(--ml-bg-surface)',
        borderColor: 'var(--ml-border)',
        boxShadow: 'var(--ml-shadow)',
      }}
    >
      <div
        className="flex items-center justify-between border-b px-4 py-3"
        style={{ borderColor: 'var(--ml-border)' }}
      >
        <span
          className="text-xs font-semibold uppercase tracking-widest"
          style={{ color: 'var(--ml-text-secondary)' }}
        >
          文档目录
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 transition-colors hover:bg-[var(--ml-bg-hover)]"
          style={{ color: 'var(--ml-text-muted)' }}
          title="收起目录 (Ctrl+\)"
        >
          <X size={14} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2.5">
        {items.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs" style={{ color: 'var(--ml-text-muted)' }}>
            当前文档没有标题层级
          </div>
        ) : (
          <nav className="flex flex-col gap-0.5">
            {items.map((item) => {
              const indent = Math.max(0, item.level - minLevel) * 12
              const isActive = activeId === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className="truncate rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors"
                  style={{
                    paddingLeft: `${10 + indent}px`,
                    background: isActive ? 'var(--ml-accent-soft)' : 'transparent',
                    color: isActive
                      ? 'var(--ml-accent)'
                      : item.level === minLevel
                        ? 'var(--ml-text-heading)'
                        : 'var(--ml-text-secondary)',
                    fontWeight: isActive || item.level === minLevel ? 600 : 400,
                  }}
                  title={item.text}
                >
                  {item.text}
                </button>
              )
            })}
          </nav>
        )}
      </div>
    </aside>
  )
}
