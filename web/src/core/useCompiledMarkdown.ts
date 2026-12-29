import { useEffect, useMemo, useRef, useState } from 'react'
import { compileMarkdown, type CompiledMarkdown, type CompileOptions } from './markdown'

const WORKER_CHAR_THRESHOLD = 40_000

let sharedWorker: Worker | null = null
let workerBroken = false

function getSharedWorker(): Worker | null {
  if (workerBroken || typeof Worker === 'undefined') return null
  if (!sharedWorker) {
    try {
      sharedWorker = new Worker(new URL('./markdown.worker.ts', import.meta.url), {
        type: 'module',
      })
    } catch {
      workerBroken = true
      return null
    }
  }
  return sharedWorker
}

const EMPTY_COMPILED: CompiledMarkdown = {
  hast: { type: 'root', children: [] },
  toc: [],
  frontmatter: [],
  footnotes: {},
  readingMinutes: 1,
  charCount: 0,
}

export function useCompiledMarkdown(
  markdown: string,
  options: CompileOptions = {},
): {
  compiled: CompiledMarkdown
  isCompiling: boolean
} {
  const cjkSpacing = Boolean(options.cjkSpacing)
  const useAsync =
    markdown.length >= WORKER_CHAR_THRESHOLD && typeof Worker !== 'undefined' && !workerBroken

  const syncCompiled = useMemo(
    () => (useAsync ? null : compileMarkdown(markdown, { cjkSpacing })),
    [markdown, cjkSpacing, useAsync],
  )

  const [asyncCompiled, setAsyncCompiled] = useState<CompiledMarkdown | null>(null)
  const [isCompiling, setIsCompiling] = useState(false)
  const reqIdRef = useRef(0)

  useEffect(() => {
    if (!useAsync) {
      setIsCompiling(false)
      return
    }

    const worker = getSharedWorker()
    if (!worker) {
      setAsyncCompiled(compileMarkdown(markdown, { cjkSpacing }))
      setIsCompiling(false)
      return
    }

    const reqId = ++reqIdRef.current
    setIsCompiling(true)

    const handleMessage = (event: MessageEvent<{ id: number; result: CompiledMarkdown }>) => {
      if (event.data.id !== reqId) return
      setAsyncCompiled(event.data.result)
      setIsCompiling(false)
    }

    const handleError = () => {
      workerBroken = true
      if (reqId === reqIdRef.current) {
        setAsyncCompiled(compileMarkdown(markdown, { cjkSpacing }))
        setIsCompiling(false)
      }
    }

    worker.addEventListener('message', handleMessage)
    worker.addEventListener('error', handleError)
    worker.postMessage({ id: reqId, markdown, options: { cjkSpacing } })

    return () => {
      worker.removeEventListener('message', handleMessage)
      worker.removeEventListener('error', handleError)
    }
  }, [markdown, cjkSpacing, useAsync])

  return {
    compiled: syncCompiled ?? asyncCompiled ?? EMPTY_COMPILED,
    isCompiling: useAsync && isCompiling,
  }
}
