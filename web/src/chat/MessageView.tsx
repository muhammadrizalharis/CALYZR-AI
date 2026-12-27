import { memo, useState } from 'react'
import type { Message } from '../../../shared/api.ts'
import { Icon } from '../base/icons.tsx'
import { Button } from '../base/ui.tsx'
import { Markdown } from '../markdown/render.ts'

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button variant="plain" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}>
      <Icon name="copy" />{copied ? 'Tersalin' : 'Salin'}
    </Button>
  )
}

export const MessageView = memo(function MessageView({ message, modelName }: { message: Message; modelName: string }) {
  if (message.role === 'user') {
    return (
      <article aria-label="Pesan Anda" className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-raised px-4 py-2.5 break-words whitespace-pre-wrap">
        {message.content}
      </article>
    )
  }
  const running = message.status === 'running'
  return (
    <article aria-label="Jawaban" aria-busy={running} className="grid min-w-0 gap-2">
      <p className="text-xs font-medium text-brand">{modelName}</p>
      {message.content && <Markdown source={message.content} />}
      {running && <span className="berkedip inline-block h-4 w-2 bg-brand" role="img" aria-label="Sedang menjawab" />}
      {message.sources.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Sumber:</span>
          {message.sources.map((source) => (
            <a key={source.number} href={`#/catatan/${source.note_id}`} className="max-w-full truncate rounded-full border border-line px-3 py-0.5 hover:bg-raised">
              [{source.number}] {source.title}
            </a>
          ))}
        </div>
      )}
      {!running && (
        <div className="flex items-center gap-2 text-sm text-muted">
          {message.content && <CopyButton text={message.content} />}
          {message.status !== 'done' && <span>{message.status === 'stopped' ? 'Dihentikan' : 'Tidak selesai'}</span>}
        </div>
      )}
    </article>
  )
})
