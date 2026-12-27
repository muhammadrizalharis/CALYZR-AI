/** Penyedia Ollama diuji terhadap server tiruan, bukan layanan sungguhan. */
import assert from 'node:assert/strict'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test, type TestContext } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import type { Chat, Credits, ModelList } from '../../shared/api.ts'
import { start } from './help.ts'

type Handler = (request: IncomingMessage, response: ServerResponse, body: any) => void

/** Tiruan Ollama. `answer` menangani /api/chat. */
async function fakeOllama(t: TestContext, answer: Handler, tags = { models: [{ name: 'tiruan:1b' }] }): Promise<string> {
  const server = createServer(async (request, response) => {
    let text = ''
    for await (const chunk of request) text += chunk
    if (request.url === '/api/tags') response.end(JSON.stringify(tags))
    else answer(request, response, JSON.parse(text))
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

const line = (content: string, done = false) => `${JSON.stringify({ message: { role: 'assistant', content }, done })}\n`

test('jawaban diteruskan walau potongannya terbelah di tengah baris', async (t) => {
  let received: any
  const ollamaUrl = await fakeOllama(t, async (_request, response, body) => {
    received = body
    const bytes = Buffer.from(line('Halo ') + line('dunia é') + line('', true))
    for (let i = 0; i < bytes.length; i += 7) {
      response.write(bytes.subarray(i, i + 7))
      await wait(1)
    }
    response.end()
  })
  const app = await start(t, { ollamaUrl })
  const ani = await app.signIn('ani')
  const { body: list } = await ani.get<ModelList>('/models')
  const model = list.models.find(({ provider }) => provider === 'Ollama')!
  assert.deepEqual([model.id, model.language_model, model.credits], ['ollama/tiruan:1b', true, 5])

  const { answer, end } = await ani.askAll('Apa kabar?', 'ollama/tiruan:1b')
  assert.deepEqual([answer.content, answer.status], ['Halo dunia é', 'done'])
  assert.equal(end.credits.used, 5)
  assert.deepEqual(received, { model: 'tiruan:1b', messages: [{ role: 'user', content: 'Apa kabar?' }], stream: true })
})

test('catatan yang cocok dikirim ke model dan yang dikutip menjadi sumber', async (t) => {
  let messages: { content: string }[] = []
  const ollamaUrl = await fakeOllama(t, (_request, response, body) => {
    messages = body.messages
    response.end(line('Rapat hari Senin [1].') + line('', true))
  })
  const app = await start(t, { ollamaUrl })
  const ani = await app.signIn('ani')
  const { body: note } = await ani.post('/notes', { title: 'Jadwal rapat', body: 'Rapat bulanan setiap Senin pertama.' })
  const { answer } = await ani.askAll('Kapan rapat bulanan?', 'ollama/tiruan:1b', true)
  assert.match(messages[0]!.content, /\[1\] Jadwal rapat\nRapat bulanan/)
  assert.deepEqual(answer.sources, [{ number: 1, note_id: note.id, title: 'Jadwal rapat' }])
})

test('Stop memutus sambungan ke Ollama', async (t) => {
  let closed = false
  const ollamaUrl = await fakeOllama(t, (_request, response) => {
    response.write(line('Sedang berpikir'))
    response.on('close', () => (closed = true))
  })
  const app = await start(t, { ollamaUrl })
  const ani = await app.signIn('ani')
  const { body: chat } = await ani.post<Chat>('/chats')
  for await (const event of ani.ask(chat.id, 'Halo', 'ollama/tiruan:1b')) {
    if (event.type === 'text') await ani.post(`/chats/${chat.id}/stop`)
    if (event.type === 'end') assert.deepEqual([event.answer.status, event.answer.content, event.error], ['stopped', 'Sedang berpikir', undefined])
  }
  await t.waitFor(() => assert.ok(closed), { timeout: 2000 })
})

test('kegagalan dijelaskan tanpa rincian, dan kreditnya kembali bila belum ada jawaban', async (t) => {
  t.mock.method(console, 'error', () => {})
  const failures: [string, Handler, RegExp][] = [
    ['status 500', (_q, response) => void response.writeHead(500).end('rahasia dalam'), /menolak permintaan \(500\)/],
    ['kesalahan di aliran', (_q, response) => void response.end('{"error":"rahasia dalam"}\n'), /gagal menjawab/],
    ['bukan JSON', (_q, response) => void response.end('<html>rahasia dalam\n'), /tidak bisa dibaca/],
    ['pengalihan', (_q, response) => void response.writeHead(302, { Location: 'http://127.0.0.1:1/' }).end(), /tidak bisa dihubungi/],
    ['terputus', (request) => void request.socket.destroy(), /tidak bisa dihubungi/],
  ]
  for (const [name, handler, message] of failures) {
    const app = await start(t, { ollamaUrl: await fakeOllama(t, handler) })
    const ani = await app.signIn('ani')
    const { end, answer } = await ani.askAll('Halo', 'ollama/tiruan:1b')
    assert.equal(answer.status, 'failed', name)
    assert.match(end.error!, message, name)
    assert.doesNotMatch(end.error!, /rahasia/)
    assert.equal((await ani.get<Credits>('/credits')).body.used, 0, name)
  }
})

test('Ollama yang mati tidak mengganggu penyedia bawaan', async (t) => {
  const app = await start(t, { ollamaUrl: 'http://127.0.0.1:1' })
  const ani = await app.signIn('ani')
  const { body } = await ani.get<ModelList>('/models')
  assert.deepEqual(body.unreachable, ['Ollama'])
  assert.match((await ani.askAll('2 + 2')).answer.content, /\*\*4\*\*/)
  await assert.rejects(() => ani.askAll('Halo', 'ollama/apa-saja'), /503/)
})
