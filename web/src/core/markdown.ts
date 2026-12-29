import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkFrontmatter from 'remark-frontmatter'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import remarkRehype from 'remark-rehype'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import type { Schema } from 'hast-util-sanitize'
import rehypeKatex from 'rehype-katex'
import rehypeHighlight from 'rehype-highlight'
import { visit } from 'unist-util-visit'
import type { Element, Root, Text } from 'hast'
import type { FrontmatterEntry, TocItem } from '../types'

/**
 * Custom sanitize schema: keep safe HTML + GFM task lists + math spans/classes
 * while stripping dangerous scripts/event handlers before KaTeX & highlight run.
 */
const sanitizeSchema: Schema = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    'mark',
    'kbd',
    'sub',
    'sup',
    'details',
    'summary',
    'figure',
    'figcaption',
  ],
  attributes: {
    ...defaultSchema.attributes,
    '*': [...(defaultSchema.attributes?.['*'] ?? []), 'className', 'id', 'title'],
    a: [...(defaultSchema.attributes?.a ?? []), 'href', 'title', 'target', 'rel'],
    img: [...(defaultSchema.attributes?.img ?? []), 'src', 'alt', 'title', 'width', 'height'],
    code: [['className', /^language-./, 'math-inline', 'math-display']],
    span: [['className', 'math-inline', 'math-display']],
    div: [...(defaultSchema.attributes?.div ?? []), ['className', 'math-display']],
    input: [['disabled', true], ['type', 'checkbox'], 'checked'],
  },
}

const BLOCK_LINE_TAGS = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'li',
  'pre',
  'table',
  'tr',
  'hr',
])

function extractText(node: Element | Text): string {
  if (node.type === 'text') return node.value
  return node.children
    .map((child) => {
      if (child.type === 'text' || child.type === 'element') {
        return extractText(child)
      }
      return ''
    })
    .join('')
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-') || 'section'
}

function parseSimpleYaml(raw: string): FrontmatterEntry[] {
  const entries: FrontmatterEntry[] = []
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const idx = trimmed.indexOf(':')
    if (idx <= 0) continue
    const key = trimmed.slice(0, idx).trim()
    const value = trimmed
      .slice(idx + 1)
      .trim()
      .replace(/^["']|["']$/g, '')
    if (key) entries.push({ key, value })
  }
  return entries
}

export function extractFrontmatter(markdown: string): {
  entries: FrontmatterEntry[]
  lineCount: number
} {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
  if (!match) return { entries: [], lineCount: 0 }
  const entries = parseSimpleYaml(match[1])
  const lineCount = match[0].split(/\r?\n/).length
  return { entries, lineCount }
}

export interface CompiledMarkdown {
  hast: Root
  toc: TocItem[]
  frontmatter: FrontmatterEntry[]
  readingMinutes: number
  charCount: number
}

/**
 * Remark plugin that preserves original line numbers onto hast data so that
 * sanitize & raw HTML plugins don't accidentally drop them.
 */
function rehypeInjectSourceLineAndToc(toc: TocItem[]) {
  const usedIds = new Map<string, number>()

  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      node.properties = node.properties ?? {}
      const startLine = node.position?.start?.line
      if (startLine && BLOCK_LINE_TAGS.has(node.tagName)) {
        node.properties['data-line'] = String(startLine)
      }

      if (/^h[1-4]$/.test(node.tagName)) {
        const level = Number(node.tagName[1])
        const text = extractText(node).trim()
        if (!text) return
        const base = slugify(text)
        const seen = usedIds.get(base) ?? 0
        usedIds.set(base, seen + 1)
        const id = seen === 0 ? base : `${base}-${seen}`
        node.properties.id = id
        toc.push({ id, text, level, line: startLine ?? 1 })
      }
    })
  }
}

/**
 * Check if a <pre> node wraps a mermaid code block before highlight.js mangles it.
 */
function rehypeMarkMermaid() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      if (node.tagName !== 'pre' || !node.children.length) return
      const first = node.children[0]
      if (first.type !== 'element' || first.tagName !== 'code') return
      const className = first.properties?.className
      const classes = Array.isArray(className) ? className.map(String) : []
      if (classes.includes('language-mermaid')) {
        node.properties = node.properties ?? {}
        node.properties['data-mermaid'] = 'true'
        // Prevent rehype-highlight from altering mermaid source
        first.properties = { ...first.properties, className: ['nohighlight', 'language-mermaid'] }
      }
    })
  }
}

export function computeReadingStats(markdown: string): {
  charCount: number
  readingMinutes: number
} {
  const stripped = markdown
    .replace(/^---\r?\n[\s\S]*?\r?\n---/, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[#>*_`[\]()-]/g, '')
  const cjk = (stripped.match(/[\u4e00-\u9fff]/g) ?? []).length
  const latinWords = (stripped.replace(/[\u4e00-\u9fff]/g, ' ').match(/\b\w+\b/g) ?? []).length
  const charCount = stripped.replace(/\s+/g, '').length
  const readingMinutes = Math.max(1, Math.round(cjk / 320 + latinWords / 200))
  return { charCount, readingMinutes }
}

export function compileMarkdown(markdown: string): CompiledMarkdown {
  const toc: TocItem[] = []
  const { entries: frontmatter } = extractFrontmatter(markdown)
  const { charCount, readingMinutes } = computeReadingStats(markdown)

  const processor = unified()
    .use(remarkParse)
    .use(remarkFrontmatter, ['yaml'])
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSanitize, sanitizeSchema)
    .use(rehypeInjectSourceLineAndToc, toc)
    .use(rehypeMarkMermaid)
    .use(rehypeKatex, { throwOnError: false, strict: 'ignore' as const })
    .use(rehypeHighlight, { detect: false, ignoreMissing: true })

  const mdast = processor.parse(markdown)
  const hast = processor.runSync(mdast) as Root

  return {
    hast,
    toc,
    frontmatter,
    readingMinutes,
    charCount,
  }
}
