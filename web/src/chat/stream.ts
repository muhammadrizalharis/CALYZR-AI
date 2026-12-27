/** Membaca jawaban mengalir dan menggabungkannya dengan pesan yang sudah tersimpan. */
import type { Message, ReplyEvent } from '../../../shared/api.ts'

/** Kejadian SSE dipisah baris kosong. Satu potongan jaringan bisa berisi setengah atau beberapa kejadian. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ReplyEvent> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let rest = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) return
      rest += decoder.decode(value, { stream: true })
      const complete = rest.split('\n\n')
      rest = complete.pop()!
      for (const event of complete) yield JSON.parse(event.slice('data: '.length)) as ReplyEvent
    }
  } finally {
    await reader.cancel()
  }
}

export interface Exchange {
  question: Message
  answer: Message
}

/** Pesan dari server, ditambah tanya jawab yang sedang mengalir dan belum ada di sana. */
export function mergeMessages(saved: Message[], live: Exchange | undefined): Message[] {
  if (!live || saved.some(({ id, status }) => id === live.answer.id && status !== 'running')) return saved
  return [...saved.filter(({ id }) => id < live.question.id), live.question, live.answer]
}
