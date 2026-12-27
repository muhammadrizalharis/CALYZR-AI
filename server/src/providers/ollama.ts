/** Penyedia Ollama. Alamatnya hanya dari OLLAMA_URL, tidak pernah dari pengguna. */
import { ProviderError, type Passage, type Provider, type ProviderModel, type ReplyRequest, type Turn } from './provider.ts'

const MAX_LINE = 1_000_000
const LIST_SECONDS = 30
const REPLY_MINUTES = 5

interface Chunk {
  message?: { content?: string }
  done?: boolean
  error?: string
}

export function instructions(passages: Passage[]): Turn[] {
  if (!passages.length) return []
  const notes = passages.map((passage, i) => `[${i + 1}] ${passage.title}\n${passage.text}`).join('\n\n')
  return [{
    role: 'user',
    content: 'Berikut potongan catatan saya. Bila dipakai, sebutkan nomornya, misalnya [1]. ' +
      `Bila jawabannya tidak ada di catatan, katakan begitu.\n\n${notes}`,
  }]
}

async function* lines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder()
  let rest = ''
  for await (const bytes of body) {
    rest += decoder.decode(bytes, { stream: true })
    const complete = rest.split('\n')
    rest = complete.pop()!
    if (rest.length > MAX_LINE) throw new ProviderError('Jawaban Ollama tidak bisa dibaca.')
    yield* complete.filter((line) => line.trim())
  }
  if (rest.trim()) yield rest
}

export function ollama(url: string, credits: number): Provider {
  let known: { models: ProviderModel[]; until: number } | null = null

  async function call(path: string, signal: AbortSignal, body?: unknown): Promise<Response> {
    const response = await fetch(url + path, {
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
      headers: { 'Content-Type': 'application/json' },
      // Layanan yang diatur pemilik server tidak boleh mengalihkan permintaan ke alamat lain.
      redirect: 'error',
      signal,
    }).catch((error: unknown) => {
      throw signal.aborted ? error : new ProviderError('Ollama tidak bisa dihubungi.')
    })
    if (response.ok) return response
    await response.body?.cancel()
    throw new ProviderError(`Ollama menolak permintaan (${response.status}).`)
  }

  return {
    id: 'ollama',
    name: 'Ollama',
    languageModel: true,
    credits,

    async models() {
      if (known && known.until > Date.now()) return known.models
      try {
        const response = await call('/api/tags', AbortSignal.timeout(3000))
        const { models } = (await response.json()) as { models: { name: string }[] }
        known = {
          models: models.map(({ name }) => ({ id: name, name, description: 'Model bahasa di Ollama.' })),
          until: Date.now() + LIST_SECONDS * 1000,
        }
        return known.models
      } catch {
        throw new ProviderError('Ollama tidak bisa dihubungi.')
      }
    },

    async *reply({ model, turns, passages, signal }: ReplyRequest) {
      const limit = AbortSignal.any([signal, AbortSignal.timeout(REPLY_MINUTES * 60_000)])
      const messages = [...instructions(passages), ...turns]
      const response = await call('/api/chat', limit, { model, messages, stream: true })
      for await (const line of lines(response.body!)) {
        let chunk: Chunk
        try {
          chunk = JSON.parse(line)
        } catch {
          throw new ProviderError('Jawaban Ollama tidak bisa dibaca.')
        }
        if (chunk.error) {
          console.error('Ollama:', chunk.error)
          throw new ProviderError('Ollama gagal menjawab.')
        }
        if (chunk.message?.content) yield chunk.message.content
        if (chunk.done) return
      }
    },
  }
}
