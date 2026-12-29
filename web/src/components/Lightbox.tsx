import { useEffect, useState } from 'react'
import { Minus, Plus, RotateCcw, X } from 'lucide-react'

export type LightboxContent =
  | { kind: 'image'; src: string; alt: string }
  | { kind: 'svg'; html: string; title: string }

export function Lightbox({
  content,
  onClose,
}: {
  content: LightboxContent | null
  onClose: () => void
}) {
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    setZoom(1)
  }, [content])

  useEffect(() => {
    if (!content) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(3.5, +(z + 0.25).toFixed(2)))
      if (e.key === '-') setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [content, onClose])

  if (!content) return null

  return (
    <div
      className="ml-animate-in fixed inset-0 z-50 flex flex-col items-center justify-center p-6 backdrop-blur-md"
      style={{ background: 'rgba(10, 10, 12, 0.72)' }}
      onClick={onClose}
      onWheel={(e) => {
        e.preventDefault()
        setZoom((z) => {
          const next = e.deltaY < 0 ? z + 0.15 : z - 0.15
          return Math.min(3.5, Math.max(0.5, +next.toFixed(2)))
        })
      }}
    >
      <div
        className="flex max-h-[88vh] max-w-[92vw] items-center justify-center overflow-auto rounded-2xl p-4"
        style={{
          background: content.kind === 'svg' ? 'var(--ml-bg-elevated)' : 'transparent',
          boxShadow: content.kind === 'svg' ? 'var(--ml-shadow)' : 'none',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
            transition: 'transform 0.12s ease-out',
          }}
        >
          {content.kind === 'image' ? (
            <img
              src={content.src}
              alt={content.alt}
              className="max-h-[80vh] max-w-[84vw] rounded-lg object-contain shadow-2xl"
            />
          ) : (
            <div
              className="min-w-[420px]"
              dangerouslySetInnerHTML={{ __html: content.html }}
            />
          )}
        </div>
      </div>

      <div
        className="mt-4 flex items-center gap-1 rounded-full border px-2 py-1 text-xs shadow-lg"
        style={{
          background: 'rgba(26, 26, 30, 0.88)',
          borderColor: 'rgba(255, 255, 255, 0.14)',
          color: '#e5e7eb',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="rounded-full p-1.5 hover:bg-white/10"
          onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
          title="缩小"
        >
          <Minus size={14} />
        </button>
        <span className="min-w-[44px] text-center font-mono">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          className="rounded-full p-1.5 hover:bg-white/10"
          onClick={() => setZoom((z) => Math.min(3.5, +(z + 0.25).toFixed(2)))}
          title="放大"
        >
          <Plus size={14} />
        </button>
        <button
          type="button"
          className="rounded-full p-1.5 hover:bg-white/10"
          onClick={() => setZoom(1)}
          title="重置"
        >
          <RotateCcw size={13} />
        </button>
        <div className="mx-1 h-4 w-px bg-white/15" />
        <button
          type="button"
          className="rounded-full p-1.5 hover:bg-white/10"
          onClick={onClose}
          title="关闭 (Esc)"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
