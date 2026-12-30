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
import type { Element, ElementContent, Root, Text } from 'hast'
import type { FrontmatterEntry, TocItem } from '../types'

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

const CALLOUT_META: Record<string, { label: string; kind: string }> = {
  NOTE: { label: '说明', kind: 'note' },
  TIP: { label: '提示', kind: 'tip' },
  IMPORTANT: { label: '重要', kind: 'important' },
  WARNING: { label: '注意', kind: 'warning' },
  CAUTION: { label: '警示', kind: 'caution' },
}

const CJK_SKIP_TAGS = new Set(['code', 'pre', 'script', 'style', 'kbd', 'math', 'svg'])
const CJK_BOUNDARY_RE =
  /([\u4e00-\u9fff\u3400-\u4dbf])([A-Za-z0-9])|([A-Za-z0-9])([\u4e00-\u9fff\u3400-\u4dbf])/g
const MAX_HIGHLIGHT_CODE_CHARS = 25_000
const MAX_CJK_SPACING_DOC_CHARS = 60_000
const FRONTMATTER_SCAN_LIMIT = 16_384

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
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-') || 'section'
  )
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
  const head =
    markdown.length > FRONTMATTER_SCAN_LIMIT ? markdown.slice(0, FRONTMATTER_SCAN_LIMIT) : markdown
  const match = head.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
  if (!match) return { entries: [], lineCount: 0 }
  const entries = parseSimpleYaml(match[1])
  const lineCount = match[0].split(/\r?\n/).length
  return { entries, lineCount }
}

export interface CompileOptions {
  cjkSpacing?: boolean
}

export interface CompiledMarkdown {
  hast: Root
  toc: TocItem[]
  frontmatter: FrontmatterEntry[]
  footnotes: Record<string, string>
  readingMinutes: number
  charCount: number
}

function rehypeInjectSourceLineAndToc(toc: TocItem[], footnotes: Record<string, string>) {
  const usedIds = new Map<string, number>()

  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      node.properties = node.properties ?? {}
      const startLine = node.position?.start?.line
      if (startLine && BLOCK_LINE_TAGS.has(node.tagName)) {
        node.properties['data-line'] = String(startLine)
      }

      // Extract footnote definitions for hover preview cards
      if (node.tagName === 'section') {
        const cls = Array.isArray(node.properties.className)
          ? node.properties.className.map(String)
          : []
        if (cls.includes('footnotes')) {
          visit(node, 'element', (fnItem: Element) => {
            if (fnItem.tagName !== 'li' || !fnItem.properties?.id) return
            const id = String(fnItem.properties.id)
            const raw = extractText(fnItem).replace(/[↩\u21a9]\s*$/u, '').trim()
            if (raw) {
              footnotes[id] = raw
            }
          })
        }
      }

      // Enable interactive task checkboxes by attaching their source line
      if (node.tagName === 'li') {
        const cls = node.properties.className
        const isTask = Array.isArray(cls)
          ? cls.map(String).includes('task-list-item')
          : String(cls ?? '').includes('task-list-item')

        if (isTask && startLine) {
          for (const child of node.children) {
            if (child.type === 'element' && child.tagName === 'input' && child.properties?.type === 'checkbox') {
              delete child.properties.disabled
              child.properties['data-task-line'] = String(startLine)
              break
            }
            if (child.type === 'element' && child.tagName === 'p') {
              const nested = child.children[0]
              if (nested?.type === 'element' && nested.tagName === 'input' && nested.properties?.type === 'checkbox') {
                delete nested.properties.disabled
                nested.properties['data-task-line'] = String(startLine)
                break
              }
            }
          }
        }
      }

      if (/^h[1-4]$/.test(node.tagName)) {
        const cls = Array.isArray(node.properties.className)
          ? node.properties.className.map(String)
          : []
        if (cls.includes('sr-only')) return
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
 * Transform GitHub / Obsidian alert blockquotes:
 * > [!NOTE] / [!TIP] / [!IMPORTANT] / [!WARNING] / [!CAUTION]
 */
function rehypeTransformCallouts() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      if (node.tagName !== 'blockquote') return
      const firstParaIdx = node.children.findIndex(
        (c): c is Element => c.type === 'element' && c.tagName === 'p',
      )
      if (firstParaIdx === -1) return

      const firstPara = node.children[firstParaIdx] as Element
      const firstChild = firstPara.children[0]
      if (!firstChild || firstChild.type !== 'text') return

      const match = firstChild.value.match(
        /^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]*([^\r\n]*))?(?:\r?\n|$)/i,
      )
      if (!match) return

      const rawType = match[1].toUpperCase()
      const meta = CALLOUT_META[rawType]
      if (!meta) return

      const customTitle = match[2]?.trim()
      const remainder = firstChild.value.slice(match[0].length)

      if (remainder.length > 0) {
        firstChild.value = remainder
      } else {
        firstPara.children.shift()
        if (firstPara.children[0]?.type === 'element' && firstPara.children[0].tagName === 'br') {
          firstPara.children.shift()
        }
      }

      const hasRemainingParaContent = firstPara.children.some(
        (c) => c.type !== 'text' || c.value.trim().length > 0,
      )
      if (!hasRemainingParaContent) {
        node.children.splice(firstParaIdx, 1)
      }

      const titleNode: Element = {
        type: 'element',
        tagName: 'div',
        properties: {
          className: ['ml-callout-title'],
          'data-callout-kind': meta.kind,
        },
        children: [{ type: 'text', value: customTitle || meta.label }],
      }

      const existingCls = Array.isArray(node.properties?.className)
        ? node.properties.className.map(String)
        : []
      node.properties = {
        ...node.properties,
        className: [...existingCls, 'ml-callout', `ml-callout-${meta.kind}`],
      }

      node.children = [titleNode, ...(node.children as ElementContent[])]
    })
  }
}

/**
 * Pure visual optical spacing between CJK ideographs and Latin/digits.
 * Uses empty `<span class="ml-cjk-gap">` elements so copying text never injects extra spaces.
 */
function rehypeCjkSpacing() {
  const walk = (node: Element | Root) => {
    if (node.type === 'element') {
      if (CJK_SKIP_TAGS.has(node.tagName)) return
      const cls = Array.isArray(node.properties?.className)
        ? node.properties.className.map(String)
        : []
      if (cls.some((c) => c.startsWith('katex') || c.startsWith('math'))) return
    }

    const nextChildren: ElementContent[] = []
    let changed = false

    for (const child of node.children as ElementContent[]) {
      if (child.type === 'element') {
        walk(child)
        nextChildren.push(child)
        continue
      }
      if (child.type !== 'text') {
        nextChildren.push(child)
        continue
      }

      const val = child.value
      CJK_BOUNDARY_RE.lastIndex = 0
      if (!CJK_BOUNDARY_RE.test(val)) {
        nextChildren.push(child)
        continue
      }

      changed = true
      CJK_BOUNDARY_RE.lastIndex = 0
      let cursor = 0
      let m: RegExpExecArray | null
      while ((m = CJK_BOUNDARY_RE.exec(val)) !== null) {
        const splitPos = m.index + 1
        if (splitPos > cursor) {
          nextChildren.push({ type: 'text', value: val.slice(cursor, splitPos) })
        }
        nextChildren.push({
          type: 'element',
          tagName: 'span',
          properties: { className: ['ml-cjk-gap'], 'aria-hidden': 'true' },
          children: [],
        })
        cursor = splitPos
        // Step back 1 char so adjacent transitions (e.g. 中A中) also match
        CJK_BOUNDARY_RE.lastIndex = splitPos
      }
      if (cursor < val.length) {
        nextChildren.push({ type: 'text', value: val.slice(cursor) })
      }
    }

    if (changed) {
      node.children = nextChildren
    }
  }

  return (tree: Root) => {
    walk(tree)
  }
}

function getTextLengthCapped(node: Element | Text, cap: number): number {
  if (node.type === 'text') return node.value.length
  let total = 0
  for (const child of node.children) {
    if (child.type === 'text' || child.type === 'element') {
      total += getTextLengthCapped(child, cap - total)
      if (total > cap) return total
    }
  }
  return total
}

function rehypeSkipHugeCodeHighlight() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      if (node.tagName !== 'pre' || !node.children.length) return
      const first = node.children[0]
      if (first.type !== 'element' || first.tagName !== 'code') return
      const className = first.properties?.className
      const classes = Array.isArray(className) ? className.map(String) : []
      if (classes.includes('nohighlight')) return
      if (getTextLengthCapped(first, MAX_HIGHLIGHT_CODE_CHARS) > MAX_HIGHLIGHT_CODE_CHARS) {
        first.properties = { ...first.properties, className: [...classes, 'nohighlight'] }
      }
    })
  }
}

function rehypeStripPositions() {
  return (tree: Root) => {
    visit(tree, (node) => {
      if ('position' in node) {
        delete (node as { position?: unknown }).position
      }
    })
  }
}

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
        first.properties = { ...first.properties, className: ['nohighlight', 'language-mermaid'] }
      }
    })
  }
}

export function computeReadingStats(markdown: string): {
  charCount: number
  readingMinutes: number
} {
  const len = markdown.length
  let i = 0

  // Skip optional YAML frontmatter at top of file
  if (markdown.startsWith('---\n') || markdown.startsWith('---\r\n')) {
    const closeIdx = markdown.indexOf('\n---', 3)
    if (closeIdx !== -1 && closeIdx < FRONTMATTER_SCAN_LIMIT) {
      const nl = markdown.indexOf('\n', closeIdx + 4)
      i = nl === -1 ? len : nl + 1
    }
  }

  let cjk = 0
  let latinWords = 0
  let charCount = 0
  let inLatinWord = false
  let inFence = false
  let atLineStart = true

  while (i < len) {
    if (atLineStart && markdown.startsWith('```', i)) {
      inFence = !inFence
      const nl = markdown.indexOf('\n', i + 3)
      i = nl === -1 ? len : nl + 1
      atLineStart = true
      inLatinWord = false
      continue
    }

    const code = markdown.charCodeAt(i)
    if (code === 10 || code === 13) {
      atLineStart = true
      inLatinWord = false
      i++
      continue
    }
    atLineStart = false

    if (inFence) {
      i++
      continue
    }

    if (code <= 32) {
      inLatinWord = false
      i++
      continue
    }

    // Skip common Markdown punctuation
    if (
      code === 35 || // #
      code === 62 || // >
      code === 42 || // *
      code === 95 || // _
      code === 96 || // `
      code === 91 || // [
      code === 93 || // ]
      code === 40 || // (
      code === 41 || // )
      code === 45 // -
    ) {
      inLatinWord = false
      i++
      continue
    }

    charCount++
    if (code >= 0x4e00 && code <= 0x9fff) {
      cjk++
      inLatinWord = false
    } else if (
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      (code >= 48 && code <= 57)
    ) {
      if (!inLatinWord) {
        latinWords++
        inLatinWord = true
      }
    } else {
      inLatinWord = false
    }
    i++
  }

  const readingMinutes = Math.max(1, Math.round(cjk / 320 + latinWords / 200))
  return { charCount, readingMinutes }
}

export function compileMarkdown(
  markdown: string,
  options: CompileOptions = {},
): CompiledMarkdown {
  const toc: TocItem[] = []
  const footnotes: Record<string, string> = {}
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
    .use(rehypeInjectSourceLineAndToc, toc, footnotes)
    .use(rehypeTransformCallouts)
    .use(rehypeMarkMermaid)
    .use(rehypeSkipHugeCodeHighlight)
    .use(rehypeKatex, { throwOnError: false, strict: 'ignore' as const })
    .use(rehypeHighlight, { detect: false, ignoreMissing: true })

  // Avoid 3x-5x DOM node explosion on giant CJK+Latin documents
  if (options.cjkSpacing && markdown.length <= MAX_CJK_SPACING_DOC_CHARS) {
    processor.use(rehypeCjkSpacing)
  }

  // Strip AST position metadata once data-line/toc are extracted to cut memory & Worker clone cost
  processor.use(rehypeStripPositions)

  const mdast = processor.parse(markdown)
  const hast = processor.runSync(mdast) as Root

  return {
    hast,
    toc,
    frontmatter,
    footnotes,
    readingMinutes,
    charCount,
  }
}
