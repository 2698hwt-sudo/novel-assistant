import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import CharacterCount from '@tiptap/extension-character-count'
import { useEffect, useRef } from 'react'
import { playKeystroke } from '../lib/sound'
import type { AppSettings } from '../lib/api'

interface EditorProps {
  content: string
  onUpdate: (html: string) => void
  settings: Pick<AppSettings, 'fontFamily' | 'fontSize' | 'lineHeight' | 'typingSound' | 'typingSoundVolume'>
  placeholder?: string
}

export default function Editor({ content, onUpdate, settings, placeholder }: EditorProps) {
  const lastSoundRef = useRef(0)

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: placeholder ?? '开始书写你的故事…' }),
      CharacterCount
    ],
    content,
    editorProps: {
      attributes: {
        class: 'prose-editor',
        style: `font-family: ${settings.fontFamily}; font-size: ${settings.fontSize}px; line-height: ${settings.lineHeight};`
      },
      handleKeyDown: () => {
        // 节流：按键音最短间隔 20ms，避免连按爆音
        const now = performance.now()
        if (now - lastSoundRef.current > 20) {
          playKeystroke()
          lastSoundRef.current = now
        }
        return false
      }
    },
    onUpdate: ({ editor }) => {
      onUpdate(editor.getHTML())
    }
  })

  // 外部内容变化时同步（切换章节）
  useEffect(() => {
    if (editor && editor.getHTML() !== content) {
      editor.commands.setContent(content, false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content])

  return (
    <div className="h-full overflow-y-auto px-8 py-6">
      <div className="mx-auto max-w-3xl">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
