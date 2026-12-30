import { compileMarkdown, type CompiledMarkdown, type CompileOptions } from './markdown'

interface WorkerRequest {
  id: number
  markdown: string
  options: CompileOptions
}

interface WorkerResponse {
  id: number
  result?: CompiledMarkdown
  error?: string
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { id, markdown, options } = event.data
  try {
    const result = compileMarkdown(markdown, options)
    const response: WorkerResponse = { id, result }
    self.postMessage(response)
  } catch (err) {
    const response: WorkerResponse = {
      id,
      error: err instanceof Error ? err.message : String(err),
    }
    self.postMessage(response)
  }
}
