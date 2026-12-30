import { describe, expect, it } from 'vitest'
import { visit } from 'unist-util-visit'
import type { Element } from 'hast'
import { compileMarkdown, extractFrontmatter } from '../markdown'
import { compareSemver, toggleHighlightAroundLine, toggleTaskAtLine } from '../markdownUtils'
import { detectEol } from '../../stores/appStore'

describe('compileMarkdown', () => {
  it('extracts frontmatter, unique TOC slugs, data-line, math, mermaid, and task checkboxes', () => {
    const md = [
      '---',
      'title: 测试文档',
      'author: MarkLeaf',
      '---',
      '',
      '# 重复标题',
      '',
      '行内公式 $a^2 + b^2 = c^2$',
      '',
      '## 重复标题',
      '',
      '- [ ] 待办事项',
      '- [x] 已完成事项',
      '',
      '```mermaid',
      'flowchart LR',
      'A --> B',
      '```',
      '',
      '| A | B |',
      '| - | - |',
      '| 1 | 2 |',
    ].join('\n')

    const res = compileMarkdown(md)
    expect(res.frontmatter).toEqual([
      { key: 'title', value: '测试文档' },
      { key: 'author', value: 'MarkLeaf' },
    ])
    expect(res.toc.map((t) => t.id)).toEqual(['重复标题', '重复标题-1'])

    let hasMath = false
    let hasMermaid = false
    let hasTable = false
    let taskLines: string[] = []
    let blockLines = 0

    visit(res.hast, 'element', (node: Element) => {
      const cls = String(node.properties?.className ?? '')
      if (cls.includes('katex')) hasMath = true
      if (node.tagName === 'pre' && node.properties?.['data-mermaid'] === 'true') hasMermaid = true
      if (node.tagName === 'table') hasTable = true
      if (node.properties?.['data-line']) blockLines++
      if (node.tagName === 'input' && node.properties?.['data-task-line']) {
        expect(node.properties.disabled).toBeUndefined()
        taskLines.push(String(node.properties['data-task-line']))
      }
    })

    expect(hasMath).toBe(true)
    expect(hasMermaid).toBe(true)
    expect(hasTable).toBe(true)
    expect(blockLines).toBeGreaterThan(3)
    expect(taskLines).toEqual(['12', '13'])
  })

  it('transforms GitHub/Obsidian callouts without affecting normal blockquotes', () => {
    const md = [
      '> [!TIP] 自定义提示',
      '> 这是一条提示正文。',
      '',
      '> [!WARNING]',
      '> 这是警告内容。',
      '',
      '> 这是普通引用块。',
    ].join('\n')

    const res = compileMarkdown(md)
    const callouts: Array<{ cls: string; title: string }> = []
    let plainQuotes = 0

    visit(res.hast, 'element', (node: Element) => {
      if (node.tagName !== 'blockquote') return
      const cls = Array.isArray(node.properties?.className)
        ? node.properties.className.map(String).join(' ')
        : ''
      if (cls.includes('ml-callout')) {
        const titleEl = node.children.find(
          (c): c is Element => c.type === 'element' && String(c.properties?.className ?? '').includes('ml-callout-title'),
        )
        const titleText =
          titleEl?.children[0]?.type === 'text' ? titleEl.children[0].value : ''
        callouts.push({ cls, title: titleText })
      } else {
        plainQuotes++
      }
    })

    expect(callouts).toHaveLength(2)
    expect(callouts[0].cls).toContain('ml-callout-tip')
    expect(callouts[0].title).toBe('自定义提示')
    expect(callouts[1].cls).toContain('ml-callout-warning')
    expect(callouts[1].title).toBe('注意')
    expect(plainQuotes).toBe(1)
  })

  it('strips unsafe scripts and inline event handlers via rehype-sanitize', () => {
    const md = 'Hello <script>alert(1)</script><img src="x" onerror="alert(2)" /> world'
    const res = compileMarkdown(md)
    let hasScript = false
    let hasOnError = false

    visit(res.hast, 'element', (node: Element) => {
      if (node.tagName === 'script') hasScript = true
      if (node.properties && 'onError' in node.properties) hasOnError = true
      if (node.properties && 'onerror' in node.properties) hasOnError = true
    })

    expect(hasScript).toBe(false)
    expect(hasOnError).toBe(false)
  })

  it('returns empty frontmatter when absent', () => {
    expect(extractFrontmatter('# No frontmatter')).toEqual({ entries: [], lineCount: 0 })
  })

  it('extracts GFM footnote definitions for hover previews', () => {
    const md = '正文引用[^note1]。\n\n[^note1]: 这是脚注预览内容。'
    const res = compileMarkdown(md)
    const values = Object.values(res.footnotes)
    expect(values.length).toBe(1)
    expect(values[0]).toContain('这是脚注预览内容')
  })

  it('injects optical CJK/Latin gap spans only when cjkSpacing is enabled and skips code', () => {
    const md = '中文MarkLeaf阅读器与 `中文Code` 测试。'
    const withGap = compileMarkdown(md, { cjkSpacing: true })
    const withoutGap = compileMarkdown(md, { cjkSpacing: false })

    let gapsEnabled = 0
    let gapsInCode = 0
    visit(withGap.hast, 'element', (node: Element) => {
      if (node.tagName === 'code') {
        visit(node, 'element', (inner: Element) => {
          if (String(inner.properties?.className ?? '').includes('ml-cjk-gap')) gapsInCode++
        })
      }
      if (String(node.properties?.className ?? '').includes('ml-cjk-gap')) gapsEnabled++
    })

    let gapsDisabled = 0
    visit(withoutGap.hast, 'element', (node: Element) => {
      if (String(node.properties?.className ?? '').includes('ml-cjk-gap')) gapsDisabled++
    })

    expect(gapsEnabled).toBeGreaterThanOrEqual(2)
    expect(gapsInCode).toBe(0)
    expect(gapsDisabled).toBe(0)
  })

  it('strips AST positions, skips huge code highlighting, and skips cjkSpacing on very large docs', () => {
    const bigCode = 'const x = 1;\n'.repeat(2200) // ~28,600 chars
    const bigCjk = '中文MarkLeaf阅读器与2026年性能测试。\n'.repeat(2700) // ~64,800 chars
    const md = `${bigCjk}\n\`\`\`js\n${bigCode}\`\`\`\n`

    const start = performance.now()
    const res = compileMarkdown(md, { cjkSpacing: true })
    const elapsed = performance.now() - start

    let hasPosition = false
    let gapsCount = 0
    let bigCodeSkipped = false

    visit(res.hast, (node) => {
      if ('position' in node && (node as { position?: unknown }).position !== undefined) {
        hasPosition = true
      }
      if (node.type === 'element') {
        const el = node as Element
        const cls = Array.isArray(el.properties?.className)
          ? el.properties.className.map(String)
          : []
        if (cls.includes('ml-cjk-gap')) gapsCount++
        if (el.tagName === 'code' && cls.includes('nohighlight')) bigCodeSkipped = true
      }
    })

    expect(hasPosition).toBe(false)
    expect(gapsCount).toBe(0)
    expect(bigCodeSkipped).toBe(true)
    expect(elapsed).toBeLessThan(3000)
  })
})

describe('toggleHighlightAroundLine', () => {
  it('wraps and unwraps inline <mark> highlights while preserving CRLF', () => {
    const src = '# Title\r\n这是一段用于测试荧光笔高亮的正文。\r\n第三行'
    const added = toggleHighlightAroundLine(src, 2, '荧光笔高亮')
    expect(added).not.toBeNull()
    expect(added!.action).toBe('added')
    expect(added!.content).toBe('# Title\r\n这是一段用于测试<mark>荧光笔高亮</mark>的正文。\r\n第三行')

    const removed = toggleHighlightAroundLine(added!.content, 2, '荧光笔高亮')
    expect(removed).not.toBeNull()
    expect(removed!.action).toBe('removed')
    expect(removed!.content).toBe(src)
  })

  it('rejects multiline or unmatched selections safely', () => {
    const src = '第一行\n第二行'
    expect(toggleHighlightAroundLine(src, 1, '第一行\n第二行')).toBeNull()
    expect(toggleHighlightAroundLine(src, 1, '不存在的文本')).toBeNull()
  })
})

describe('toggleTaskAtLine', () => {
  it('toggles unordered, indented, and ordered task items while preserving CRLF', () => {
    const src = '# List\r\n- [ ] first\r\n  * [X] second\r\n1. [ ] third\r\nplain line'
    const step1 = toggleTaskAtLine(src, 2, true)
    expect(step1).toBe('# List\r\n- [x] first\r\n  * [X] second\r\n1. [ ] third\r\nplain line')

    const step2 = toggleTaskAtLine(step1!, 3, false)
    expect(step2).toBe('# List\r\n- [x] first\r\n  * [ ] second\r\n1. [ ] third\r\nplain line')

    const step3 = toggleTaskAtLine(step2!, 4, true)
    expect(step3).toBe('# List\r\n- [x] first\r\n  * [ ] second\r\n1. [x] third\r\nplain line')
  })

  it('returns null for non-task lines or out-of-range lines', () => {
    const src = '# Heading\n- normal bullet\n'
    expect(toggleTaskAtLine(src, 1, true)).toBeNull()
    expect(toggleTaskAtLine(src, 2, true)).toBeNull()
    expect(toggleTaskAtLine(src, 0, true)).toBeNull()
    expect(toggleTaskAtLine(src, 99, true)).toBeNull()
  })
})

describe('compareSemver & detectEol', () => {
  it('compares semantic versions accurately', () => {
    expect(compareSemver('0.2.0', '0.3.0')).toBe(-1)
    expect(compareSemver('v0.10.0', 'v0.2.0')).toBe(1)
    expect(compareSemver('v0.3.0', '0.3.0')).toBe(0)
    expect(compareSemver('1.0.0-beta.1', '1.0.0')).toBe(0)
  })

  it('detects CRLF vs LF line endings', () => {
    expect(detectEol('a\r\nb\r\nc')).toBe('\r\n')
    expect(detectEol('a\nb\nc')).toBe('\n')
  })
})
