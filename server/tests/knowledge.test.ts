import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Note, NoteMatch, NoteSummary } from '../../shared/api.ts'
import { SearchIndex, splitPassages } from '../src/knowledge/bm25.ts'
import { MAX_NOTES, MAX_TOTAL } from '../src/knowledge/notes.ts'
import { sentences, stem, terms } from '../src/knowledge/words.ts'
import { start } from './help.ts'
import { quality, table } from './mutu-pencarian.ts'

test('imbuhan dibuang sehingga kata yang serumpun bertemu', () => {
  const families = [
    ['meminjam', 'dipinjam', 'peminjaman', 'pinjamnya'], ['menyimpan', 'disimpan', 'penyimpanan', 'simpanan'],
    ['memakai', 'dipakai', 'pemakaian'], ['bulan', 'bulanan'], ['menata', 'penataan'], ['jadwal', 'jadwalnya'],
  ]
  for (const family of families) assert.equal(new Set(family.map(stem)).size, 1, family.map(stem).join(' '))
  assert.deepEqual(terms('Apakah rapat itu di aula?'), ['rapat', 'aula'])
  assert.deepEqual(['buku', '2026', 'wifi'].map(stem), ['buku', '2026', 'wifi'])
})

test('kalimat dipisah tanpa tertipu singkatan dan nomor daftar', () => {
  assert.deepEqual(sentences('Dr. Ani datang. Ia membawa 2.500 buku! Benar?\n1. Pertama\n\n---'), [
    'Dr. Ani datang.', 'Ia membawa 2.500 buku!', 'Benar?', '1. Pertama',
  ])
})

test('catatan panjang dipecah tanpa ada kata yang hilang', () => {
  const body = `${'pendek\n\n'.repeat(3)}${'kata panjang '.repeat(200)}\n\n${'x'.repeat(1600)}\n\nakhir`
  const passages = splitPassages(body)
  assert.ok(passages.length >= 5 && passages.every((passage) => passage && passage.length <= 700))
  assert.equal(passages.join('').replace(/\s/g, ''), body.replace(/\s/g, ''))
  assert.deepEqual(splitPassages(' \n\n '), [])
})

test('BM25: kata langka, judul, dan catatan pendek lebih berharga', () => {
  const index = new SearchIndex([
    { id: 1, title: 'Umum', body: 'buku buku buku buku' },
    { id: 2, title: 'Umum', body: 'buku proyektor' },
    { id: 3, title: 'Proyektor', body: 'cara menyalakan alat' },
    { id: 4, title: 'Umum', body: `proyektor ${'hal lain yang dibahas panjang lebar '.repeat(15)}` },
  ])
  const order = (query: string) => index.search(query, 10).map(({ noteId }) => noteId)
  assert.deepEqual(order('proyektor'), [3, 2, 4])
  assert.equal(order('buku proyektor')[0], 2)
  assert.deepEqual(order('tidak-ada'), [])
  assert.deepEqual(order('yang dan di'), [])
  assert.equal(index.search('buku', 1).length, 1)
  assert.deepEqual(new SearchIndex([]).search('apa saja', 5), [])
})

test('mutu pencarian tidak turun dari yang tertulis di dokumentasi', () => {
  const { bm25, 'hitung-kata': baseline } = quality
  assert.ok(bm25.first >= 0.9 && bm25.topThree >= 0.95, table)
  assert.ok(bm25.meanReciprocalRank > baseline.meanReciprocalRank)
  const document = readFileSync(new URL('../../docs/PENCARIAN.md', import.meta.url), 'utf8')
  assert.ok(document.includes(table), `Perbarui tabel di docs/PENCARIAN.md:\n${table}`)
})

test('catatan: tulis, ubah, cari, dan hapus', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { body: note } = await ani.post<Note>('/notes', { title: 'Jadwal rapat', body: 'Rapat bulanan hari Senin.' })
  await ani.post('/notes', { title: 'Lain', body: 'Kunci gudang ada di Citra.' })
  const search = async (query: string) => (await ani.get<NoteMatch[]>(`/notes/search?q=${encodeURIComponent(query)}`)).body

  assert.equal((await search('kapan rapat?'))[0]!.note_id, note.id)
  await ani.put(`/notes/${note.id}`, { title: 'Jadwal rapat', body: 'Dipindah ke hari Kamis.' })
  assert.match((await search('jadwal rapat'))[0]!.excerpt, /Kamis/)
  assert.deepEqual((await ani.get<NoteSummary[]>('/notes')).body.map(({ title }) => title).sort(), ['Jadwal rapat', 'Lain'])
  assert.equal((await ani.remove(`/notes/${note.id}`)).status, 204)
  assert.deepEqual(await search('jadwal'), [])
  assert.equal((await ani.get('/notes/search')).status, 422)
})

test('catatan orang lain tidak bisa dibuka, diubah, atau muncul di pencarian dan jawaban', async (t) => {
  const app = await start(t)
  const [ani, budi] = [await app.signIn('ani'), await app.signIn('budi')]
  const { body: note } = await ani.post<Note>('/notes', { title: 'Rahasia', body: 'Kode brankas adalah kenari.' })
  const missing = await budi.get('/notes/999')
  for (const [method, body] of [['GET'], ['PUT', { title: 'x', body: 'x' }], ['DELETE']] as const) {
    const answer = await budi.call(method, `/notes/${note.id}`, body)
    assert.deepEqual([answer.status, answer.body], [404, missing.body], method)
  }
  assert.deepEqual((await budi.get('/notes/search?q=brankas')).body, [])
  const { answer } = await budi.askAll('Apa kode brankas?', 'bawaan/catatan', true)
  assert.doesNotMatch(answer.content, /kenari/)
  assert.deepEqual(answer.sources, [])
})

test('jawaban dari catatan menyebut sumbernya, dan tidak memakainya bila tidak diminta', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { body: note } = await ani.post<Note>('/notes', { title: 'Jadwal rapat', body: 'Rapat bulanan diadakan Senin pertama.' })
  const { answer } = await ani.askAll('Kapan rapat bulanan diadakan?', 'bawaan/serbaguna', true)
  assert.match(answer.content, /Senin pertama\. \[1\]/)
  assert.deepEqual(answer.sources, [{ number: 1, note_id: note.id, title: 'Jadwal rapat' }])
  assert.doesNotMatch((await ani.askAll('Kapan rapat bulanan diadakan?', 'bawaan/serbaguna', false)).answer.content, /Senin/)
})

test('batas jumlah dan ukuran catatan', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  assert.equal((await ani.post('/notes', { title: 'Besar', body: 'x'.repeat(20_001) })).status, 422)
  const add = (body: string) => app.db.run('INSERT INTO notes (user_id, title, body, updated_at) VALUES (?, ?, ?, 0)', ani.user.id, 'n', body)
  add('x'.repeat(MAX_TOTAL - 10))
  assert.equal((await ani.post('/notes', { title: 'Lebih', body: 'x'.repeat(11) })).status, 409)
  const { body: last } = await ani.post<Note>('/notes', { title: 'Pas', body: 'x'.repeat(10) })
  assert.equal((await ani.put(`/notes/${last.id}`, { title: 'Pas', body: 'y'.repeat(10) })).status, 200)
  app.db.run('DELETE FROM notes')
  for (let i = 0; i < MAX_NOTES; i++) add('x')
  assert.match((await ani.post('/notes', { title: 'Lebih', body: 'x' })).body.detail, /Paling banyak 200/)
})
