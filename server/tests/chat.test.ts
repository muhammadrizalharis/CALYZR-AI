import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Chat, ChatSummary, Credits, Message, ModelList } from '../../shared/api.ts'
import { closeInterrupted, emptyOldTrash, titleFrom } from '../src/chat/chats.ts'
import { toMarkdown } from '../src/chat/export.ts'
import { citedSources, history } from '../src/chat/replies.ts'
import { send, start } from './help.ts'

const LONG_TEXT = Array.from({ length: 60 }, (_, i) => `Kalimat nomor ${i} membahas jadwal rapat dan anggaran panitia tahun ini.`).join(' ')

/** Tunggu sampai jawaban di basis data tidak lagi berjalan. */
async function settled(t: TestContext, read: () => Promise<Message>): Promise<Message> {
  return t.waitFor(async () => {
    const message = await read()
    assert.notEqual(message.status, 'running')
    return message
  }, { timeout: 3000 })
}

test('jawaban mengalir lalu tersimpan', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { events, answer, end, chatId } = await ani.askAll('Hitung (12 + 8) × 3')

  assert.deepEqual([events[0]!.type, events.at(-1)!.type], ['start', 'end'])
  const pieces = events.flatMap((event) => (event.type === 'text' ? [event.text] : []))
  assert.ok(pieces.length > 3)
  assert.equal(pieces.join(''), answer.content)
  assert.match(answer.content, /\*\*60\*\*/)
  assert.deepEqual(end.credits, { daily: 100, used: 1 })

  const { body: chat } = await ani.get<Chat>(`/chats/${chatId}`)
  assert.equal(chat.title, 'Hitung (12 + 8) × 3')
  assert.deepEqual(chat.messages.map(({ role, status }) => [role, status]), [['user', 'done'], ['assistant', 'done']])
  assert.equal(chat.messages[1]!.content, answer.content)
})

test('Stop menghentikan pekerjaan di server dan menyimpan yang sudah jadi', async (t) => {
  const app = await start(t, { wordDelay: 15 })
  const ani = await app.signIn('ani')
  const { body: chat } = await ani.post<Chat>('/chats')
  let received = 0
  for await (const event of ani.ask(chat.id, `Ringkas: ${LONG_TEXT}`)) {
    if (event.type === 'text' && ++received === 3) assert.deepEqual((await ani.post(`/chats/${chat.id}/stop`)).body, { stopped: true })
    if (event.type === 'end') assert.equal(event.answer.status, 'stopped')
  }
  assert.ok(received < 10, `masih menerima ${received} potongan`)
  const saved = (await ani.get<Chat>(`/chats/${chat.id}`)).body.messages[1]!
  assert.equal(saved.status, 'stopped')
  assert.ok(saved.content.split(' ').length < 12)
  assert.deepEqual((await ani.post(`/chats/${chat.id}/stop`)).body, { stopped: false })
})

test('memutus sambungan juga menghentikan pekerjaan', async (t) => {
  const app = await start(t, { wordDelay: 15 })
  const ani = await app.signIn('ani')
  const { body: chat } = await ani.post<Chat>('/chats')
  const browser = new AbortController()
  await assert.rejects(async () => {
    for await (const event of ani.ask(chat.id, `Ringkas: ${LONG_TEXT}`, undefined, false, browser.signal)) {
      if (event.type === 'text') browser.abort()
    }
  }, { name: 'AbortError' })
  const saved = await settled(t, async () => (await ani.get<Chat>(`/chats/${chat.id}`)).body.messages[1]!)
  assert.equal(saved.status, 'stopped')
})

test('satu percakapan hanya punya satu jawaban berjalan, dan tiap orang paling banyak dua', async (t) => {
  const app = await start(t, { wordDelay: 15 })
  const ani = await app.signIn('ani')
  const running: { chat: Chat; answer: ReturnType<typeof ani.ask> }[] = []
  for (let i = 0; i < 2; i++) {
    const { body: chat } = await ani.post<Chat>('/chats')
    const answer = ani.ask(chat.id, `Ringkas: ${LONG_TEXT}`)
    assert.equal((await answer.next()).value!.type, 'start')
    running.push({ chat, answer })
  }
  await assert.rejects(() => ani.ask(running[0]!.chat.id, '1 + 1').next(), /409 Jawaban sebelumnya/)
  const { body: third } = await ani.post<Chat>('/chats')
  await assert.rejects(() => ani.ask(third.id, '1 + 1').next(), /409 Paling banyak 2/)
  for (const { chat, answer } of running) {
    await ani.post(`/chats/${chat.id}/stop`)
    await Array.fromAsync(answer)
  }
  assert.equal((await Array.fromAsync(ani.ask(third.id, '1 + 1'))).at(-1)!.type, 'end')
})

test('menonaktifkan akun menghentikan jawabannya yang sedang berjalan', async (t) => {
  const app = await start(t, { wordDelay: 15 })
  const [admin, ani] = [await app.signIn('kepala', 'admin'), await app.signIn('ani')]
  const { body: chat } = await ani.post<Chat>('/chats')
  const answer = ani.ask(chat.id, `Ringkas: ${LONG_TEXT}`)
  await answer.next()
  await admin.put(`/manage/users/${ani.user.id}`, { role: 'user', active: false })
  const end = (await Array.fromAsync(answer)).at(-1)!
  assert.ok(end.type === 'end' && end.answer.status === 'stopped')
})

test('jawaban yang terputus karena aplikasi mati ditandai saat mulai lagi', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { chatId } = await ani.askAll('1 + 1')
  app.db.run("UPDATE messages SET status = 'running' WHERE role = 'assistant'")
  closeInterrupted(app.db)
  assert.equal((await ani.get<Chat>(`/chats/${chatId}`)).body.messages[1]!.status, 'stopped')
})

test('percakapan orang lain dijawab sama dengan yang tidak ada', async (t) => {
  const app = await start(t)
  const [ani, budi] = [await app.signIn('ani'), await app.signIn('budi')]
  const { chatId } = await ani.askAll('Rahasia ani 2 + 2')
  const attempts: [string, string, unknown?][] = [
    ['GET', ''], ['PUT', '', { title: 'dicuri', pinned: true }], ['DELETE', ''], ['POST', '/stop'], ['GET', '/export'],
    ['POST', '/messages', { text: 'halo', model: 'bawaan/serbaguna', use_notes: false }],
  ]
  for (const [method, suffix, body] of attempts) {
    const theirs = await budi.call(method, `/chats/${chatId}${suffix}`, body)
    const missing = await budi.call(method, `/chats/999${suffix}`, body)
    assert.deepEqual([theirs.status, theirs.body], [404, { detail: 'Percakapan tidak ditemukan.' }], `${method} ${suffix}`)
    assert.deepEqual([theirs.status, theirs.body], [missing.status, missing.body])
  }
  await ani.remove(`/chats/${chatId}`)
  assert.equal((await budi.post(`/trash/${chatId}/restore`)).status, 404)
  assert.equal((await budi.remove(`/trash/${chatId}`)).status, 404)
  assert.deepEqual((await budi.get('/chats?q=rahasia')).body, [])
  assert.equal((await ani.get('/chats?trash=true')).body.length, 1)
})

test('cari, sematkan, dan ganti nama', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const first = await ani.askAll('Hitung 100% dari 7')
  await ani.askAll('Ubah 5 mil ke km')
  const titles = async (query = '') => (await ani.get<ChatSummary[]>(`/chats${query}`)).body.map(({ title }) => title)

  assert.deepEqual(await titles('?q='), ['Ubah 5 mil ke km', 'Hitung 100% dari 7'])
  assert.deepEqual(await titles('?q=mil'), ['Ubah 5 mil ke km'])
  assert.deepEqual(await titles('?q=8,04672'), ['Ubah 5 mil ke km'])
  // Tanda % dan _ dicari apa adanya, bukan sebagai pola.
  assert.deepEqual(await titles(`?q=${encodeURIComponent('0%')}`), ['Hitung 100% dari 7'])
  assert.deepEqual(await titles('?q=_'), [])

  assert.equal((await ani.put(`/chats/${first.chatId}`, { title: '  Persen  ', pinned: true })).body.title, 'Persen')
  assert.deepEqual(await titles(), ['Persen', 'Ubah 5 mil ke km'])
  assert.equal((await ani.put(`/chats/${first.chatId}`, { title: ' ', pinned: true })).status, 422)
})

test('sampah: dipindahkan, dipulihkan, dan dihapus sungguhan', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { chatId } = await ani.askAll('1 + 1')
  assert.equal((await ani.remove(`/trash/${chatId}`)).status, 404)
  assert.equal((await ani.remove(`/chats/${chatId}`)).status, 204)
  assert.equal((await ani.get(`/chats/${chatId}`)).status, 404)
  assert.deepEqual((await ani.get('/chats')).body, [])

  assert.equal((await ani.post(`/trash/${chatId}/restore`)).body.deleted_at, null)
  assert.equal((await ani.get<Chat>(`/chats/${chatId}`)).body.messages.length, 2)

  await ani.remove(`/chats/${chatId}`)
  emptyOldTrash(app.db)
  assert.equal((await ani.get('/chats?trash=true')).body.length, 1)
  app.db.run('UPDATE chats SET deleted_at = deleted_at - 31 * 86400000')
  emptyOldTrash(app.db)
  assert.equal(app.db.get<{ total: number }>('SELECT count(*) AS total FROM messages')!.total, 0)
})

test('percakapan kosong dipakai lagi', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const [first, second] = [await ani.post('/chats'), await ani.post('/chats')]
  assert.equal(first.body.id, second.body.id)
})

test('unduhan Markdown aman dan lengkap', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { chatId } = await ani.askAll('2 + 3')
  await ani.put(`/chats/${chatId}`, { title: 'a"; filename="x.html', pinned: false })
  const file = await send(app.port, { path: `/api/chats/${chatId}/export`, headers: { Cookie: ani.cookie } })
  assert.equal(file.headers['content-disposition'], `attachment; filename="percakapan-${chatId}.md"`)
  assert.match(String(file.headers['content-type']), /^text\/markdown/)
  assert.match(file.body, /## Pertanyaan\n[^]*2 \+ 3\n[^]*## Jawaban \(bawaan\/serbaguna\)[^]*\*\*5\*\*/)
})

test('unduhan menyebut sumber dan jawaban yang tidak selesai', () => {
  const base = { id: 1, model: 'x/y', created_at: 0, role: 'assistant' as const }
  const text = toMarkdown({
    id: 1, title: 'Judul', pinned: false, updated_at: 0, deleted_at: null,
    messages: [{ ...base, content: 'Isi [1]', status: 'stopped', sources: [{ number: 1, note_id: 3, title: 'Rapat' }] }],
  })
  assert.match(text, /> \[1\] Rapat/)
  assert.match(text, /tidak selesai/)
})

test('kredit: habis, diatur khusus, dan tidak bisa diakali serentak', async (t) => {
  const app = await start(t)
  const [admin, ani] = [await app.signIn('kepala', 'admin'), await app.signIn('ani')]
  await admin.put('/manage/credits', { daily: 1 })
  await ani.askAll('1 + 1')
  await assert.rejects(() => ani.askAll('1 + 1'), /429 Sisa kredit/)

  await admin.put(`/manage/credits/${ani.user.id}`, { daily: 3 })
  assert.deepEqual((await ani.get<Credits>('/credits')).body, { daily: 3, used: 1 })
  const chats = []
  for (let i = 0; i < 3; i++) {
    chats.push(await ani.post<Chat>('/chats'))
    app.db.run("UPDATE chats SET title = 'terpakai'")
    app.db.run("INSERT INTO messages (chat_id, role, content, status, created_at) VALUES (?, 'user', 'x', 'done', 0)", chats[i]!.body.id)
  }
  const results = await Promise.allSettled(chats.map(({ body }) => Array.fromAsync(ani.ask(body.id, '1 + 1'))))
  assert.equal(results.filter(({ status }) => status === 'fulfilled').length, 2)
  assert.equal((await ani.get<Credits>('/credits')).body.used, 3)

  await admin.put(`/manage/credits/${ani.user.id}`, { daily: null })
  assert.deepEqual((await admin.get('/manage/credits')).body.users.map((user: any) => [user.username, user.daily, user.custom]),
    [['ani', 1, false], ['kepala', 1, false]])
  assert.equal((await admin.put(`/manage/credits/${ani.user.id}`, { daily: -1 })).status, 422)
  assert.equal((await admin.put('/manage/credits/999', { daily: 1 })).status, 404)
})

test('pertanyaan yang tidak sah tidak memotong kredit', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { body: chat } = await ani.post<Chat>('/chats')
  for (const model of ['tidak/ada', 'bawaan/tidak-ada', 'bawaan/', 'bawaan']) {
    await assert.rejects(() => ani.ask(chat.id, 'halo', model).next(), /422 Model itu/)
  }
  await assert.rejects(() => ani.ask(chat.id, '   ').next(), /422 Pertanyaan wajib/)
  await assert.rejects(() => ani.ask(chat.id, 'x'.repeat(12_001)).next(), /422 Pertanyaan harus/)
  assert.equal((await ani.get<Credits>('/credits')).body.used, 0)
})

test('daftar model menyebut mana yang bukan model bahasa', async (t) => {
  const app = await start(t)
  const { body } = await (await app.signIn('ani')).get<ModelList>('/models')
  assert.ok(body.models.length >= 6)
  assert.ok(body.models.every((model) => model.id.startsWith('bawaan/') && !model.language_model))
})

test('judul dipotong di batas kata', () => {
  assert.equal(titleFrom('Halo\n  dunia'), 'Halo dunia')
  assert.equal(titleFrom('kata '.repeat(30)), `${'kata '.repeat(12).trim()}…`)
  assert.equal(titleFrom('x'.repeat(100)), `${'x'.repeat(60)}…`)
})

test('riwayat dipotong dari yang paling lama', () => {
  const message = (content: string): Message => ({ id: 1, role: 'user', content, model: null, status: 'done', sources: [], created_at: 0 })
  const turns = history([message('lama'.repeat(5000)), message(''), message('baru'.repeat(2000))], 'tanya')
  assert.deepEqual(turns.map(({ content }) => content.slice(0, 4)), ['baru', 'tany'])
})

test('hanya catatan yang dikutip yang menjadi sumber', () => {
  const passages = [1, 2, 3].map((noteId) => ({ noteId, title: `Catatan ${noteId}`, text: '' }))
  assert.deepEqual(citedSources('Menurut [3], dan [9] serta [0].', passages), [{ number: 3, note_id: 3, title: 'Catatan 3' }])
})
