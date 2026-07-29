import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import CharacterCount from '@tiptap/extension-character-count'
import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react'
import { playKeystroke, configureSound } from '../lib/sound'
import type { AppSettings } from '../lib/api'

interface EditorProps {
  content: string
  onUpdate: (html: string) => void
  settings: Pick<
    AppSettings,
    'fontFamily' | 'fontSize' | 'lineHeight' | 'typingSound' | 'typingSoundVolume' | 'typingSoundStyle'
  >
  placeholder?: string
}

export interface EditorHandle {
  focus: () => void
}

const Editor = forwardRef<EditorHandle, EditorProps>(function Editor(
  { content, onUpdate, settings, placeholder },
  ref,
) {
  const lastSoundRef = useRef(0)

  // settings 变化时同步到音效模块
  useEffect(() => {
    configureSound(settings)
  }, [settings])

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: placeholder ?? '开始书写你的故事…' }),
      CharacterCount,
    ],
    content,
    editorProps: {
      attributes: {
        class: 'prose-editor',
        style: `font-family: ${settings.fontFamily}; font-size: ${settings.fontSize}px; line-height: ${settings.lineHeight};`,
      },
      handleKeyDown: () => {
        const now = performance.now()
        if (now - lastSoundRef.current > 20) {
          playKeystroke()
          lastSoundRef.current = now
        }
        return false
      },
    },
    onUpdate: ({ editor }) => {
      onUpdate(editor.getHTML())
    },
  })

  useImperativeHandle(ref, () => ({
    focus: () => editor?.commands.focus(),
  }))

  useEffect(() => {
    if (editor && editor.getHTML() !== content) {
      editor.commands.setContent(content, false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content])

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-8 py-6">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
})

export default Editor
