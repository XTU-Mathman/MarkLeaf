import { compileMarkdown, type CompiledMarkdown } from './markdown'

interface WorkerRequest {
  id: number
  markdown: string
}

interface WorkerResponse {
  id: number
  result: CompiledMarkdown
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { id, markdown } = event.data
  const result = compileMarkdown(markdown)
  const response: WorkerResponse = { id, result }
  self.postMessage(response)
}
