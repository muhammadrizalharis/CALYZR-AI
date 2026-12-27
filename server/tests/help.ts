/** Alat bantu pengujian: aplikasi sungguhan di port acak dengan basis data di memori. */
import { request, type IncomingHttpHeaders, type RequestOptions } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { TestContext } from 'node:test'
import type { Chat, ReplyEvent } from '../../shared/api.ts'
import type { User } from '../../shared/base.ts'
import { build, type App } from '../src/app.ts'
import { createUser, updateUser } from '../src/base/accounts.ts'
import { loadSettings, type Settings } from '../src/settings.ts'

export const PASSWORD = 'kata-sandi-uji'

export interface Answer<T = any> {
  status: number
  headers: IncomingHttpHeaders
  body: T
}

/** Permintaan mentah, supaya header seperti Host bisa dipalsukan. */
export function send(port: number, options: RequestOptions, body?: string | Buffer): Promise<Answer<string>> {
  return new Promise((resolve, reject) => {
    const outgoing = request({ host: '127.0.0.1', port, ...options }, (incoming) => {
      let text = ''
      incoming.setEncoding('utf8').on('data', (chunk) => (text += chunk))
      incoming.on('end', () => resolve({ status: incoming.statusCode!, headers: incoming.headers, body: text }))
      incoming.on('error', reject)
    })
    outgoing.on('error', reject)
    outgoing.end(body)
  })
}

export class Client {
  readonly port: number
  cookie = ''

  constructor(port: number) {
    this.port = port
  }

  async call<T = any>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Answer<T>> {
    const content = method === 'GET' ? '' : JSON.stringify(body ?? {})
    const answer = await send(this.port, {
      method,
      path: `/api${path}`,
      headers: {
        Cookie: this.cookie,
        'X-Requested-With': 'calyzr',
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(content),
        ...headers,
      },
    }, content)
    const cookie = answer.headers['set-cookie']?.[0]
    if (cookie) this.cookie = cookie.split(';')[0]!
    return { ...answer, body: answer.body && JSON.parse(answer.body) }
  }

  get = <T = any>(path: string) => this.call<T>('GET', path)
  post = <T = any>(path: string, body?: unknown) => this.call<T>('POST', path, body)
  put = <T = any>(path: string, body: unknown) => this.call<T>('PUT', path, body)
  remove = <T = any>(path: string) => this.call<T>('DELETE', path)

  /** Kirim pertanyaan dan baca kejadiannya satu per satu. */
  async *ask(chatId: number, text: string, model = 'bawaan/serbaguna', useNotes = false, signal?: AbortSignal) {
    const response = await fetch(`http://127.0.0.1:${this.port}/api/chats/${chatId}/messages`, {
      method: 'POST',
      headers: { Cookie: this.cookie, 'X-Requested-With': 'calyzr', 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model, use_notes: useNotes }),
      signal,
    })
    if (!response.ok) throw new Error(`${response.status} ${((await response.json()) as { detail: string }).detail}`)
    let rest = ''
    for await (const piece of response.body!.pipeThrough(new TextDecoderStream())) {
      rest += piece
      for (let end; (end = rest.indexOf('\n\n')) >= 0; rest = rest.slice(end + 2)) {
        yield JSON.parse(rest.slice('data: '.length, end)) as ReplyEvent
      }
    }
  }

  /** Kirim pertanyaan di percakapan baru dan tunggu sampai selesai. */
  async askAll(text: string, model?: string, useNotes?: boolean) {
    const { body: chat } = await this.post<Chat>('/chats')
    const events = await Array.fromAsync(this.ask(chat.id, text, model, useNotes))
    const end = events.at(-1)!
    if (end.type !== 'end') throw new Error('Jawabannya terputus.')
    return { chatId: chat.id, events, end, answer: end.answer }
  }
}

export interface TestApp extends App {
  port: number
  guest(): Client
  /** Buat akun langsung di basis data, lalu masuk. */
  signIn(username: string, role?: User['role']): Promise<Client & { user: User }>
}

export async function start(t: TestContext, changes: Partial<Settings> = {}): Promise<TestApp> {
  const app = build({ ...loadSettings({}), databasePath: ':memory:', wordDelay: 0, ...changes })
  await new Promise<void>((resolve) => app.server.listen(0, '127.0.0.1', resolve))
  const { port } = app.server.address() as AddressInfo
  t.after(() => {
    app.close()
    app.server.closeAllConnections()
  })
  return {
    ...app,
    port,
    guest: () => new Client(port),
    async signIn(username, role = 'user') {
      const created = await createUser(app.db, username, `Uji ${username}`, PASSWORD)
      const user = updateUser(app.db, created.id, role, true)
      const client = new Client(port)
      const answer = await client.post('/auth/login', { username, password: PASSWORD })
      if (answer.status !== 200) throw new Error(`Gagal masuk: ${answer.status}`)
      return Object.assign(client, { user })
    },
  }
}
