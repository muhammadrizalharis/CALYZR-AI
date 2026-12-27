/** Satu-satunya antarmuka yang perlu dipenuhi penyedia model. Panduannya di docs/PENYEDIA-MODEL.md. */
import type { Model } from '../../../shared/api.ts'
import { HttpError } from '../base/reply.ts'

export interface Turn {
  role: 'user' | 'assistant'
  content: string
}

/** Potongan catatan pengguna yang cocok dengan pertanyaannya. Dikutip sebagai [1], [2], dan seterusnya. */
export interface Passage {
  noteId: number
  title: string
  text: string
}

export interface ReplyRequest {
  model: string
  /** Percakapan sejauh ini. Yang terakhir selalu pertanyaan pengguna. */
  turns: Turn[]
  passages: Passage[]
  /** Penyedia wajib berhenti bekerja saat sinyal ini berbunyi. */
  signal: AbortSignal
}

export type ProviderModel = Pick<Model, 'id' | 'name' | 'description' | 'example'>

export interface Provider {
  /** Awalan nomor model, misalnya `ollama` pada `ollama/llama3.2`. */
  id: string
  name: string
  languageModel: boolean
  credits: number
  models(): Promise<ProviderModel[]>
  /** Hasilkan jawaban sedikit demi sedikit. */
  reply(request: ReplyRequest): AsyncIterable<string>
}

/** Kegagalan yang pesannya aman ditampilkan ke pengguna. */
export class ProviderError extends HttpError {
  constructor(message: string) {
    super(503, message)
  }
}
