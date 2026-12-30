import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Maximize2 } from 'lucide-react'
import { useAppStore, THEME_META } from '../stores/appStore'

interface CodeBlockProps {
  language: string
  rawCode: string
  children: React.ReactNode
  onZoomSvg?: (svgHtml: string, title: string) => void
}

let mermaidModulePromise: Promise<typeof import('mermaid')> | null = null

function loadMermaid() {
  if (!mermaidModulePromise) {
    mermaidModulePromise = import('mermaid')
  }
  return mermaidModulePromise
}

export function MermaidBlock({
  code,
  onZoomSvg,
}: {
  code: string
  onZoomSvg?: (svgHtml: string, title: string) => void
}) {
  const theme = useAppStore((s) => s.settings.theme)
  const isDark = THEME_META[theme].isDark
  const hostRef = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(typeof IntersectionObserver === 'undefined')
  const [svg, setSvg] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const idRef = useRef(`ml-mermaid-${Math.random().toString(36).slice(2, 10)}`)

  useEffect(() => {
    if (inView || !hostRef.current || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '400px 0px' },
    )
    observer.observe(hostRef.current)
    return () => observer.disconnect()
  }, [inView])

  useEffect(() => {
    if (!inView) return
    let cancelled = false
    const render = async () => {
      try {
        const mod = await loadMermaid()
        const mermaid = mod.default
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: isDark ? 'dark' : 'neutral',
          fontFamily: '"Segoe UI Variable Text", "Segoe UI", "Microsoft YaHei UI", sans-serif',
        })
        const { svg: rendered } = await mermaid.render(`${idRef.current}-${Date.now()}`, code)
        if (!cancelled) {
          setSvg(rendered)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Mermaid 图表语法解析失败')
        }
      }
    }
    void render()
    return () => {
      cancelled = true
    }
  }, [code, isDark, inView])

  if (error) {
    return (
      <div
        className="my-5 rounded-xl border px-4 py-3 text-sm"
        style={{
          borderColor: 'var(--ml-border-strong)',
          background: 'var(--ml-bg-code)',
          color: 'var(--ml-text-secondary)',
        }}
      >
        <div className="mb-1.5 font-medium" style={{ color: 'var(--ml-accent)' }}>
          Mermaid 图表暂无法渲染
        </div>
        <pre className="m-0 overflow-x-auto text-xs opacity-80">{code}</pre>
      </div>
    )
  }

  if (!svg) {
    return (
      <div
        ref={hostRef}
        className="ml-mermaid-card text-sm"
        style={{ color: 'var(--ml-text-muted)', cursor: 'default', minHeight: '96px' }}
      >
        {inView ? '正在渲染图表…' : '图表将在滚动至此处时自动渲染'}
      </div>
    )
  }

  return (
    <div
      className="ml-mermaid-card group relative"
      onClick={() => onZoomSvg?.(svg, 'Mermaid 图表')}
      title="点击放大查看图表"
    >
      <div dangerouslySetInnerHTML={{ __html: svg }} />
      <button
        type="button"
        className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] opacity-0 transition-opacity group-hover:opacity-100"
        style={{
          background: 'var(--ml-bg-surface)',
          borderColor: 'var(--ml-border)',
          color: 'var(--ml-text-secondary)',
        }}
        onClick={(e) => {
          e.stopPropagation()
          onZoomSvg?.(svg, 'Mermaid 图表')
        }}
      >
        <Maximize2 size={12} /> 放大
      </button>
    </div>
  )
}

export function CodeBlock({ language, rawCode, children, onZoomSvg }: CodeBlockProps) {
  const [copied, setCopied] = useState(false)

  if (language.toLowerCase() === 'mermaid') {
    return <MermaidBlock code={rawCode.trim()} onZoomSvg={onZoomSvg} />
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // ignore
    }
  }

  return (
    <div className="ml-codeblock group">
      <div className="ml-codeblock-header">
        <span className="font-mono uppercase tracking-wider opacity-80">
          {language || 'text'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 rounded px-2 py-0.5 transition-colors hover:bg-[var(--ml-bg-hover)]"
          style={{ color: copied ? 'var(--ml-accent)' : 'var(--ml-text-secondary)' }}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? '已复制' : '复制'}</span>
        </button>
      </div>
      <pre>{children}</pre>
    </div>
  )
}
