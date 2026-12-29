import { compileMarkdown, type CompiledMarkdown, type CompileOptions } from './markdown'

interface WorkerRequest {
  id: number
  markdown: string
  options: CompileOptions
}

interface WorkerResponse {
  id: number
  result: CompiledMarkdown
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { id, markdown, options } = event.data
  const result = compileMarkdown(markdown, options)
  const response: WorkerResponse = { id, result }
  self.postMessage(response)
}
