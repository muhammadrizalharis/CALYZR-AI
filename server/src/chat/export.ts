/** Percakapan sebagai berkas Markdown. */
import type { Chat } from '../../../shared/api.ts'

const time = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' })

export function toMarkdown({ title, messages }: Chat): string {
  const parts = messages.map(({ role, content, model, status, sources, created_at }) => {
    const heading = role === 'user' ? 'Pertanyaan' : `Jawaban (${model})`
    const notes = sources.map(({ number, title: note }) => `> [${number}] ${note}`).join('\n')
    const stopped = status === 'done' ? '' : '*Jawaban ini tidak selesai.*'
    return [`## ${heading}`, `*${time.format(created_at)} UTC*`, content, notes, stopped].filter(Boolean).join('\n\n')
  })
  return `# ${title}\n\n${parts.join('\n\n')}\n`
}
