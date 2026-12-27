/** Menjalankan jawaban, menghentikannya, dan menyimpan hasilnya. */
import type { ChatSummary, Message, Model, ReplyEvent, Source } from '../../../shared/api.ts'
import type { Database } from '../base/database.ts'
import { HttpError } from '../base/reply.ts'
import type { Notes } from '../knowledge/notes.ts'
import { ProviderError, type Passage, type Provider, type Turn } from '../providers/provider.ts'
import { addQuestion, readChat, saveAnswer } from './chats.ts'
import { charge, creditsOf, refund, today } from './credits.ts'

const MAX_ANSWER = 100_000
/** Percakapan lama tidak dikirim seluruhnya, supaya permintaannya tidak terus membesar. */
const MAX_HISTORY = 24_000
const PASSAGES = 4
const PER_USER = 2

interface Request {
  userId: number
  chat: ChatSummary
  question: string
  useNotes: boolean
  target: { model: Model; provider: Provider; name: string }
  /** Berbunyi saat peramban memutus sambungan. */
  signal: AbortSignal
}

/** Pesan terbaru yang masih muat. Jawaban yang gagal tidak ikut. */
export function history(messages: Message[], question: string): Turn[] {
  const turns: Turn[] = [{ role: 'user', content: question }]
  let size = question.length
  for (const { role, content } of messages.filter(({ content }) => content).toReversed()) {
    size += content.length
    if (size > MAX_HISTORY) break
    turns.unshift({ role, content })
  }
  return turns
}

/** Sumber yang disebut di jawaban, seperti [1]. Catatan yang tidak dikutip tidak diakui sebagai sumber. */
export function citedSources(answer: string, passages: Passage[]): Source[] {
  const cited = new Set([...answer.matchAll(/\[(\d{1,2})\]/g)].map(([, number]) => Number(number)))
  return passages.flatMap(({ noteId, title }, i) => (cited.has(i + 1) ? [{ number: i + 1, note_id: noteId, title }] : []))
}

export class Replies {
  readonly #db: Database
  readonly #notes: Notes
  readonly #running = new Map<number, { userId: number; controller: AbortController }>()

  constructor(db: Database, notes: Notes) {
    this.#db = db
    this.#notes = notes
  }

  /** Hasilnya false bila tidak ada jawaban yang sedang berjalan. */
  stop(chatId: number): boolean {
    const running = this.#running.get(chatId)
    running?.controller.abort()
    return running !== undefined
  }

  /** Hentikan semua jawaban seseorang, atau semua orang bila `userId` tidak diisi. */
  stopAll(userId?: number): void {
    for (const running of this.#running.values()) {
      if (userId === undefined || running.userId === userId) running.controller.abort()
    }
  }

  start(request: Request): AsyncIterable<ReplyEvent> {
    const { userId, chat, question, useNotes, target: { model } } = request
    if (this.#running.has(chat.id)) throw new HttpError(409, 'Jawaban sebelumnya belum selesai.')
    if ([...this.#running.values()].filter((running) => running.userId === userId).length >= PER_USER) {
      throw new HttpError(409, `Paling banyak ${PER_USER} jawaban berjalan bersamaan.`)
    }
    const passages = useNotes ? this.#notes.search(userId, question, PASSAGES) : []
    const turns = history(readChat(this.#db, chat).messages, question)
    const added = this.#db.transaction(() => {
      if (!charge(this.#db, userId, model.id, model.credits)) throw new HttpError(429, 'Sisa kredit Anda hari ini tidak cukup.')
      return addQuestion(this.#db, chat, question, model.id)
    })
    const controller = new AbortController()
    this.#running.set(chat.id, { userId, controller })
    return this.#run(request, added, turns, passages, AbortSignal.any([request.signal, controller.signal]))
  }

  async *#run(
    { userId, chat, target }: Request,
    { question, answer, title }: ReturnType<typeof addQuestion>,
    turns: Turn[],
    passages: Passage[],
    signal: AbortSignal,
  ): AsyncGenerator<ReplyEvent> {
    const day = today()
    let error: string | undefined
    // Dianggap dihentikan sampai terbukti selesai, karena generator ini bisa ditutup di tengah jalan.
    answer.status = 'stopped'
    try {
      yield { type: 'start', question, answer: { ...answer, status: 'running' }, title }
      for await (const text of target.provider.reply({ model: target.name, turns, passages, signal })) {
        if (signal.aborted) break
        answer.content += text
        yield { type: 'text', text }
        if (answer.content.length > MAX_ANSWER) throw new ProviderError('Jawabannya terlalu panjang, jadi dihentikan.')
      }
      if (!signal.aborted) answer.status = 'done'
    } catch (reason) {
      if (!signal.aborted) {
        answer.status = 'failed'
        error = explain(reason)
        if (!answer.content) refund(this.#db, userId, target.model.id, target.model.credits, day)
      }
    } finally {
      this.#running.delete(chat.id)
      answer.sources = citedSources(answer.content, passages)
      saveAnswer(this.#db, answer)
    }
    yield { type: 'end', answer, credits: creditsOf(this.#db, userId), error }
  }
}

function explain(reason: unknown): string {
  if (reason instanceof ProviderError) return reason.message
  if (reason instanceof DOMException && reason.name === 'TimeoutError') return 'Model terlalu lama menjawab.'
  console.error(reason)
  return 'Model gagal menjawab.'
}
