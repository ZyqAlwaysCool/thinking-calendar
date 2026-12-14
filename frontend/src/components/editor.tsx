'use client'

import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Undo2
} from 'lucide-react'
import { PAGE_TEXT, TOOLBAR_TEXT } from '@/lib/constants'
import { htmlToMarkdown, markdownToHtml } from '@/lib/markdown'
import { Button } from './ui/button'
import { cn } from '@/lib/utils'

type EditorProps = {
  value: string
  onChange: (val: string) => void
  minHeight?: string
  quiet?: boolean
  placeholder?: string
  readOnly?: boolean
}

export const Editor = ({
  value,
  onChange,
  minHeight = 'calc(100vh - 280px)',
  quiet = false,
  placeholder = PAGE_TEXT.editorPlaceholder,
  readOnly = false
}: EditorProps) => {
  const settingRef = useRef(false)
  const localChangeRef = useRef(false)
  const lastValueRef = useRef(value)
  const [, setActiveKey] = useState('')

  const readToolbarKey = (currentEditor: ReturnType<typeof useEditor>) => {
    if (!currentEditor) return ''
    return [
      currentEditor.isActive('bold') ? '1' : '0',
      currentEditor.isActive('italic') ? '1' : '0',
      currentEditor.isActive('code') ? '1' : '0',
      currentEditor.isActive('heading', { level: 2 }) ? '1' : '0',
      currentEditor.isActive('heading', { level: 3 }) ? '1' : '0',
      currentEditor.isActive('bulletList') ? '1' : '0',
      currentEditor.isActive('orderedList') ? '1' : '0',
      currentEditor.isActive('blockquote') ? '1' : '0',
      currentEditor.can().undo() ? '1' : '0',
      currentEditor.can().redo() ? '1' : '0'
    ].join('')
  }

  const editor = useEditor({
    editable: !readOnly,
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3]
        }
      }),
      Placeholder.configure({
        placeholder
      })
    ],
    content: markdownToHtml(value),
    editorProps: {
      attributes: {
        class:
          'prose prose-gray max-w-none min-h-[200px] text-[15px] text-gray-800 focus:outline-none dark:prose-invert dark:text-gray-100'
      }
    },
    onUpdate({ editor: currentEditor }) {
      if (settingRef.current) return
      const markdown = htmlToMarkdown(currentEditor.getHTML())
      localChangeRef.current = true
      lastValueRef.current = markdown
      onChange(markdown)
      const nextKey = readToolbarKey(currentEditor)
      setActiveKey(prev => (prev === nextKey ? prev : nextKey))
    },
    onSelectionUpdate({ editor: currentEditor }) {
      const nextKey = readToolbarKey(currentEditor)
      setActiveKey(prev => (prev === nextKey ? prev : nextKey))
    }
  })

  useEffect(() => {
    if (!editor) return
    editor.setEditable(!readOnly)
  }, [editor, readOnly])

  useEffect(() => {
    if (!editor) return
    const isLocalSync = localChangeRef.current && value === lastValueRef.current
    if (isLocalSync) {
      localChangeRef.current = false
      return
    }
    const nextHtml = markdownToHtml(value || '')
    if (nextHtml !== editor.getHTML()) {
      settingRef.current = true
      editor.commands.setContent(nextHtml)
      settingRef.current = false
      lastValueRef.current = value
    }
  }, [editor, value])

  if (!editor) return null

  const formatButtons = [
    {
      icon: Bold,
      action: () => editor.chain().focus().toggleBold().run(),
      key: 'bold',
      label: TOOLBAR_TEXT.bold,
      active: editor.isActive('bold')
    },
    {
      icon: Italic,
      action: () => editor.chain().focus().toggleItalic().run(),
      key: 'italic',
      label: TOOLBAR_TEXT.italic,
      active: editor.isActive('italic')
    },
    {
      icon: Code,
      action: () => editor.chain().focus().toggleCode().run(),
      key: 'code',
      label: TOOLBAR_TEXT.code,
      active: editor.isActive('code')
    }
  ]

  const blockButtons = [
    {
      icon: Heading2,
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      key: 'h2',
      label: TOOLBAR_TEXT.h2,
      active: editor.isActive('heading', { level: 2 })
    },
    {
      icon: Heading3,
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      key: 'h3',
      label: TOOLBAR_TEXT.h3,
      active: editor.isActive('heading', { level: 3 })
    },
    {
      icon: List,
      action: () => editor.chain().focus().toggleBulletList().run(),
      key: 'bullet',
      label: TOOLBAR_TEXT.bullet,
      active: editor.isActive('bulletList')
    },
    {
      icon: ListOrdered,
      action: () => editor.chain().focus().toggleOrderedList().run(),
      key: 'ordered',
      label: TOOLBAR_TEXT.ordered,
      active: editor.isActive('orderedList')
    },
    {
      icon: Quote,
      action: () => editor.chain().focus().toggleBlockquote().run(),
      key: 'quote',
      label: TOOLBAR_TEXT.quote,
      active: editor.isActive('blockquote')
    },
    {
      icon: Minus,
      action: () => editor.chain().focus().setHorizontalRule().run(),
      key: 'divider',
      label: TOOLBAR_TEXT.divider,
      active: false
    }
  ]

  const renderGroup = (
    items: Array<{ icon: typeof Bold; action: () => void; key: string; label: string; active: boolean }>
  ) =>
    items.map(item => {
      const Icon = item.icon
      return (
        <Button
          key={item.key}
          variant="ghost"
          size="sm"
          className={cn(
            'h-8 w-8 rounded-lg p-0',
            item.active
              ? 'bg-gray-900 text-white hover:bg-gray-800 hover:text-white dark:bg-gray-100 dark:text-gray-950 dark:hover:bg-white'
              : 'text-gray-500 hover:bg-gray-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-50'
          )}
          type="button"
          onClick={item.action}
          aria-label={item.label}
          aria-pressed={item.active}
          title={item.label}
        >
          <Icon className="h-4 w-4" />
        </Button>
      )
    })

  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl',
        quiet ? '' : 'border border-gray-200/90 bg-white dark:border-gray-800 dark:bg-gray-950'
      )}
    >
      {!readOnly ? (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 px-2.5 py-2',
            quiet
              ? 'border-b border-gray-100 dark:border-gray-800/80'
              : 'border-b border-gray-100 bg-gray-50/70 dark:border-gray-800 dark:bg-gray-900/50'
          )}
        >
          <div className="flex flex-wrap items-center gap-0.5">
            {renderGroup(formatButtons)}
            <span className="mx-1.5 h-4 w-px bg-gray-200 dark:bg-gray-800" />
            {renderGroup(blockButtons)}
          </div>
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="sm"
              type="button"
              className="h-8 w-8 rounded-lg p-0 text-gray-400 hover:text-gray-900 dark:text-gray-500 dark:hover:text-gray-100"
              onClick={() => editor.chain().focus().undo().run()}
              disabled={!editor.can().undo()}
              aria-label={TOOLBAR_TEXT.undo}
              title={TOOLBAR_TEXT.undo}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              type="button"
              className="h-8 w-8 rounded-lg p-0 text-gray-400 hover:text-gray-900 dark:text-gray-500 dark:hover:text-gray-100"
              onClick={() => editor.chain().focus().redo().run()}
              disabled={!editor.can().redo()}
              aria-label={TOOLBAR_TEXT.redo}
              title={TOOLBAR_TEXT.redo}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : null}
      <div className={cn(quiet ? 'px-1 py-4' : 'px-5 py-4')} style={{ minHeight }}>
        <EditorContent editor={editor} className="tiptap-content min-h-[200px]" />
      </div>
    </div>
  )
}
