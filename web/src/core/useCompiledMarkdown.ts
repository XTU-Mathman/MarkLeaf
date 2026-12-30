import { useEffect, useMemo, useRef, useState } from 'react'
import { compileMarkdown, type CompiledMarkdown, type CompileOptions } from './markdown'

const WORKER_CHAR_THRESHOLD = 12_000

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

  const [asyncState, setAsyncState] = useState<{
    source: string
    cjkSpacing: boolean
    compiled: CompiledMarkdown
  } | null>(null)
  const [isCompiling, setIsCompiling] = useState(false)
  const reqIdRef = useRef(0)

  useEffect(() => {
    if (!useAsync) {
      setIsCompiling(false)
      return
    }

    const worker = getSharedWorker()
    if (!worker) {
      setAsyncState({
        source: markdown,
        cjkSpacing,
        compiled: compileMarkdown(markdown, { cjkSpacing }),
      })
      setIsCompiling(false)
      return
    }

    const reqId = ++reqIdRef.current
    setIsCompiling(true)

    const handleMessage = (
      event: MessageEvent<{ id: number; result?: CompiledMarkdown; error?: string }>,
    ) => {
      if (event.data.id !== reqId) return
      if (event.data.result) {
        setAsyncState({ source: markdown, cjkSpacing, compiled: event.data.result })
      } else {
        setAsyncState({ source: markdown, cjkSpacing, compiled: EMPTY_COMPILED })
      }
      setIsCompiling(false)
    }

    const handleError = () => {
      workerBroken = true
      if (reqId === reqIdRef.current) {
        setAsyncState({
          source: markdown,
          cjkSpacing,
          compiled: compileMarkdown(markdown, { cjkSpacing }),
        })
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

  const validAsync =
    asyncState && asyncState.source === markdown && asyncState.cjkSpacing === cjkSpacing
      ? asyncState.compiled
      : null

  return {
    compiled: syncCompiled ?? validAsync ?? EMPTY_COMPILED,
    isCompiling: useAsync && (isCompiling || !validAsync),
  }
}
