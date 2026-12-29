/**
 * Pure utility functions shared between the reader UI and unit tests.
 */

const TASK_LINE_REGEX = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\](?:\s|$).*)$/

/**
 * Split text into segments preserving exact line terminators (\r\n or \n).
 */
function splitLinesPreservingEol(text: string): string[] {
  const segments = text.match(/[^\r\n]*(?:\r\n|\n|$)/g)
  if (!segments) return []
  if (segments.length > 0 && segments[segments.length - 1] === '') {
    segments.pop()
  }
  return segments
}

/**
 * Toggle a GFM task-list checkbox on a specific 1-based source line while preserving
 * all surrounding text and the document's original line endings (CRLF or LF).
 * Returns null when the line is out of bounds or not a task list item.
 */
export function toggleTaskAtLine(
  markdown: string,
  lineNumber: number,
  checked: boolean,
): string | null {
  if (!Number.isInteger(lineNumber) || lineNumber < 1) return null

  const segments = splitLinesPreservingEol(markdown)
  const idx = lineNumber - 1
  if (idx < 0 || idx >= segments.length) return null

  const segment = segments[idx]
  const eolMatch = segment.match(/(\r\n|\n)$/)
  const eol = eolMatch ? eolMatch[1] : ''
  const lineBody = eol ? segment.slice(0, -eol.length) : segment

  const match = lineBody.match(TASK_LINE_REGEX)
  if (!match) return null

  const nextMark = checked ? 'x' : ' '
  if (match[2].toLowerCase() === nextMark) return markdown

  segments[idx] = `${match[1]}${nextMark}${match[3]}${eol}`
  return segments.join('')
}

/**
 * Toggle an inline `<mark>...</mark>` highlight for `selectedText` around a 1-based
 * `lineNumber` (searching within [lineNumber - 1, lineNumber + 6] to handle wrapped
 * multi-line Markdown paragraphs). Preserves exact line endings and untouched lines.
 * Returns `{ content, action: 'added' | 'removed' }` or `null` when not safely matched.
 */
export function toggleHighlightAroundLine(
  markdown: string,
  lineNumber: number,
  selectedText: string,
): { content: string; action: 'added' | 'removed' } | null {
  const needle = selectedText.trim()
  if (!needle || needle.includes('\n') || needle.includes('\r') || needle.length > 260) {
    return null
  }
  if (!Number.isInteger(lineNumber) || lineNumber < 1) return null

  const segments = splitLinesPreservingEol(markdown)
  const startIdx = Math.max(0, lineNumber - 2)
  const endIdx = Math.min(segments.length - 1, lineNumber + 6)
  const markedNeedle = `<mark>${needle}</mark>`

  // Pass 1: if the exact marked form exists in range, unwrap it (toggle off)
  for (let i = startIdx; i <= endIdx; i++) {
    const seg = segments[i]
    const pos = seg.indexOf(markedNeedle)
    if (pos !== -1) {
      segments[i] = seg.slice(0, pos) + needle + seg.slice(pos + markedNeedle.length)
      return { content: segments.join(''), action: 'removed' }
    }
  }

  // Pass 2: wrap first plain occurrence (skipping fenced code or already-marked text)
  for (let i = startIdx; i <= endIdx; i++) {
    const seg = segments[i]
    if (/^\s*```/.test(seg)) continue
    const pos = seg.indexOf(needle)
    if (pos === -1) continue

    // Guard against nesting inside an existing <mark>...</mark>
    const before = seg.slice(0, pos)
    const openMarks = (before.match(/<mark>/gi) ?? []).length
    const closeMarks = (before.match(/<\/mark>/gi) ?? []).length
    if (openMarks > closeMarks) continue

    segments[i] = `${before}<mark>${needle}</mark>${seg.slice(pos + needle.length)}`
    return { content: segments.join(''), action: 'added' }
  }

  return null
}

/**
 * Compare two semantic version strings (optional leading "v", optional pre-release suffix).
 * Returns -1 if a < b, 0 if equal, 1 if a > b.
 */
export function compareSemver(a: string, b: string): number {
  const parse = (s: string) =>
    s
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((part) => {
        const n = Number.parseInt(part, 10)
        return Number.isFinite(n) ? n : 0
      })

  const pa = parse(a)
  const pb = parse(b)
  const len = Math.max(pa.length, pb.length)
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0
    const vb = pb[i] ?? 0
    if (va !== vb) return va < vb ? -1 : 1
  }
  return 0
}
