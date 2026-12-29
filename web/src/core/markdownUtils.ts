/**
 * Pure utility functions shared between the reader UI and unit tests.
 */

const TASK_LINE_REGEX = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\](?:\s|$).*)$/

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

  // Split preserving exact line terminators (\r\n or \n)
  const segments = markdown.match(/[^\r\n]*(?:\r\n|\n|$)/g)
  if (!segments) return null

  // Remove trailing empty sentinel produced by global match at end-of-string
  if (segments.length > 0 && segments[segments.length - 1] === '') {
    segments.pop()
  }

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
