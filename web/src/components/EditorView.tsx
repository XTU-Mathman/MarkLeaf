import { useEffect, useRef } from 'react'
import { EditorState } from '@codemirror/state'
import {
  EditorView as CMView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  drawSelection,
} from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { languages } from '@codemirror/language-data'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search'
import { tags } from '@lezer/highlight'
import { Save } from 'lucide-react'
import type { TabDoc } from '../types'

const markleafHighlight = HighlightStyle.define([
  { tag: tags.heading1, color: 'var(--ml-text-heading)', fontWeight: '700', fontSize: '1.28em' },
  { tag: tags.heading2, color: 'var(--ml-text-heading)', fontWeight: '680', fontSize: '1.15em' },
  { tag: [tags.heading3, tags.heading4], color: 'var(--ml-text-heading)', fontWeight: '650' },
  { tag: tags.strong, color: 'var(--ml-text-heading)', fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.link, color: 'var(--ml-accent)', textDecoration: 'underline' },
  { tag: tags.url, color: 'var(--ml-text-muted)' },
  { tag: [tags.processingInstruction, tags.meta, tags.comment], color: 'var(--ml-text-muted)' },
  { tag: tags.quote, color: 'var(--ml-text-secondary)', fontStyle: 'italic' },
  { tag: tags.monospace, color: 'var(--hl-built-in)' },
  { tag: tags.keyword, color: 'var(--hl-keyword)' },
  { tag: tags.string, color: 'var(--hl-string)' },
  { tag: tags.number, color: 'var(--hl-number)' },
  { tag: tags.variableName, color: 'var(--hl-title)' },
])

export function EditorView({
  tab,
  onChange,
  onCursorLineChange,
  onSave,
  onExitToRead,
}: {
  tab: TabDoc
  onChange: (content: string) => void
  onCursorLineChange: (line: number) => void
  onSave: () => void
  onExitToRead: (cursorLine: number) => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<CMView | null>(null)
  const onChangeRef = useRef(onChange)
  const onCursorLineRef = useRef(onCursorLineChange)
  const onSaveRef = useRef(onSave)
  const onExitRef = useRef(onExitToRead)

  onChangeRef.current = onChange
  onCursorLineRef.current = onCursorLineChange
  onSaveRef.current = onSave
  onExitRef.current = onExitToRead

  useEffect(() => {
    const parent = hostRef.current
    if (!parent) return

    const currentLineOf = (v: CMView) => v.state.doc.lineAt(v.state.selection.main.head).number

    const state = EditorState.create({
      doc: tab.content,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        drawSelection(),
        history(),
        highlightSelectionMatches(),
        CMView.lineWrapping,
        markdown({ base: markdownLanguage, codeLanguages: languages }),
        syntaxHighlighting(markleafHighlight),
        keymap.of([
          {
            key: 'Mod-s',
            run: () => {
              onSaveRef.current()
              return true
            },
          },
          {
            key: 'Mod-e',
            run: (v) => {
              onExitRef.current(currentLineOf(v))
              return true
            },
          },
          {
            key: 'Escape',
            run: (v) => {
              onExitRef.current(currentLineOf(v))
              return true
            },
          },
          indentWithTab,
          ...searchKeymap,
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        CMView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString())
          }
          if (update.selectionSet || update.docChanged) {
            onCursorLineRef.current(update.state.doc.lineAt(update.state.selection.main.head).number)
          }
        }),
      ],
    })

    const view = new CMView({ state, parent })
    viewRef.current = view

    const lineCount = state.doc.lines
    const targetLine = Math.min(Math.max(1, tab.editTargetLine ?? 1), lineCount)
    const lineInfo = state.doc.line(targetLine)
    onCursorLineRef.current(targetLine)
    view.dispatch({
      selection: { anchor: lineInfo.from },
      effects: CMView.scrollIntoView(lineInfo.from, { y: 'center' }),
    })
    view.focus()

    return () => {
      view.destroy()
      viewRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab.id])

  const isDirty = tab.content !== tab.savedContent
  const lineTotal = tab.content.split(/\r?\n/).length

  return (
    <div className="ml-editor-shell relative flex h-full w-full flex-col pt-[44px]">
      <div ref={hostRef} className="min-h-0 flex-1 overflow-hidden" />

      <div
        className="flex h-[32px] shrink-0 items-center justify-between border-t px-4 text-[11.5px]"
        style={{
          background: 'var(--ml-bg-surface)',
          borderColor: 'var(--ml-border)',
          color: 'var(--ml-text-muted)',
        }}
      >
        <div className="flex items-center gap-3">
          <span style={{ color: 'var(--ml-accent)' }}>辅助编辑模式</span>
          <span>{lineTotal} 行</span>
          <span>{tab.content.length.toLocaleString()} 字符</span>
          <span>{tab.eol === '\r\n' ? 'CRLF' : 'LF'}</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline">Esc / Ctrl+E 返回阅读并定位</span>
          <button
            type="button"
            onClick={onSave}
            className="flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition-colors hover:bg-[var(--ml-bg-hover)]"
            style={{ color: isDirty ? 'var(--ml-accent)' : 'var(--ml-text-secondary)' }}
          >
            <Save size={12} />
            <span>{isDirty ? '保存 (Ctrl+S)' : '已保存'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
