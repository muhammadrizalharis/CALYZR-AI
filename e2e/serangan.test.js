/** Percobaan serangan sederhana terhadap container yang sedang berjalan. Semuanya harus ditolak. */
import assert from 'node:assert/strict'
import { request } from 'node:http'
import { before, test } from 'node:test'
import { ADDRESS, ADMIN, ADMIN_PASSWORD, PASSWORD } from './bantu.ts'

const { port } = new URL(ADDRESS)
const HEADERS = { 'X-Requested-With': 'calyzr', 'Content-Type': 'application/json' }

/** Permintaan mentah, karena `fetch` merapikan alamat dan menolak header Host palsu. */
function send(options, body = '') {
  return new Promise((resolve, reject) => {
    const headers = { 'Content-Length': Buffer.byteLength(body), ...options.headers }
    const outgoing = request({ host: '127.0.0.1', port, ...options, headers }, (incoming) => {
      let text = ''
      incoming.setEncoding('utf8').on('data', (chunk) => (text += chunk))
      incoming.on('end', () => resolve({
        status: incoming.statusCode, body: text, cookie: incoming.headers['set-cookie']?.[0]?.split(';')[0] ?? '',
      }))
    })
    outgoing.on('error', reject)
    outgoing.end(body)
  })
}

const post = (path, body, cookie = '', headers = HEADERS) =>
  send({ method: 'POST', path, headers: { ...headers, Cookie: cookie } }, JSON.stringify(body))

let victim = ''
let attacker = ''
let admin = ''
before(async () => {
  const account = (username) => post('/api/auth/register', { username, name: 'Pengguna Uji', password: PASSWORD })
  victim = (await account('uji-korban')).cookie
  attacker = (await account('uji-penyerang')).cookie
  admin = (await post('/api/auth/login', { username: ADMIN, password: ADMIN_PASSWORD })).cookie
  assert.ok(victim && attacker && admin)
})

test('keluar dari folder tampilan', async () => {
  for (const path of ['/../../data/calyzr.db', '/..%2f..%2fdata%2fcalyzr.db', '/%2e%2e/server/src/main.ts', '/assets/../../package.json', '//data/calyzr.db', '/server/src/main.ts']) {
    const answer = await send({ path })
    assert.ok([400, 404].includes(answer.status), `${path}: ${answer.status}`)
    assert.doesNotMatch(answer.body, /SQLite|import/)
  }
})

test('host palsu', async () => {
  assert.equal((await send({ path: '/api/health', headers: { Host: 'jahat.example' } })).status, 400)
})

test('permintaan dari situs lain, tanpa header wajib', async () => {
  const answer = await post('/api/chats', {}, victim, { 'Content-Type': 'text/plain', Origin: 'https://jahat.example' })
  assert.equal(answer.status, 403)
})

test('isi terlalu besar', async () => {
  // Diulang, karena sambungan yang diputus terlalu cepat hanya kadang-kadang menghilangkan jawabannya.
  for (let i = 0; i < 20; i++) {
    assert.equal((await post('/api/notes', { title: 'x', body: 'x'.repeat(3_000_000) }, attacker)).status, 413)
  }
})

test('data orang lain', async () => {
  const note = JSON.parse((await post('/api/notes', { title: 'Rahasia', body: 'Kode brankas kenari.' }, victim)).body)
  const chat = JSON.parse((await post('/api/chats', {}, victim)).body)
  const attempts = [
    ['GET', `/api/notes/${note.id}`], ['DELETE', `/api/notes/${note.id}`], ['GET', `/api/chats/${chat.id}`], ['GET', `/api/chats/${chat.id}/export`],
    ['POST', `/api/chats/${chat.id}/messages`, { text: 'x', model: 'bawaan/serbaguna', use_notes: true }], ['POST', `/api/chats/${chat.id}/stop`],
  ]
  for (const [method, path, body] of attempts) {
    const answer = await send({ method, path, headers: { ...HEADERS, Cookie: attacker } }, method === 'GET' ? '' : JSON.stringify(body ?? {}))
    assert.equal(answer.status, 404, `${method} ${path}`)
    assert.doesNotMatch(answer.body, /kenari/)
  }
  assert.equal((await send({ path: `/api/notes/${note.id}`, headers: { Cookie: victim } })).status, 200)
})

test('jalur admin dan mengangkat diri menjadi admin', async () => {
  for (const path of ['/api/manage/users', '/api/manage/audit', '/api/manage/credits', '/api/usage/csv?days=7', '/api/usage?days=7&all=true']) {
    assert.equal((await send({ path, headers: { Cookie: attacker } })).status, 403, path)
    assert.equal((await send({ path })).status, 401, path)
    assert.equal((await send({ path, headers: { Cookie: admin } })).status, 200, path)
  }
  assert.equal((await post('/api/auth/register', { username: 'uji-naik', name: 'X', password: PASSWORD, role: 'admin' })).status, 422)
  const raise = await send({ method: 'PUT', path: '/api/manage/users/1', headers: { ...HEADERS, Cookie: attacker } }, '{"role":"admin","active":true}')
  assert.equal(raise.status, 403)
})

test('SQL dan kode di isian diperlakukan sebagai teks', async () => {
  const search = await send({ path: `/api/chats?q=${encodeURIComponent("' OR 1=1; DROP TABLE users; --")}`, headers: { Cookie: attacker } })
  assert.deepEqual([search.status, search.body], [200, '[]'])
  const chat = JSON.parse((await post('/api/chats', {}, attacker)).body)
  const answer = await post(`/api/chats/${chat.id}/messages`, { text: 'Hitung process.exit(1)', model: 'bawaan/hitung', use_notes: false }, attacker)
  assert.match(answer.body, /tidak dikenal/)
  assert.equal((await send({ path: '/api/health' })).status, 200)
})

test('menebak kata sandi', async () => {
  const guesses = await Promise.all(Array.from({ length: 12 }, (_, i) => post('/api/auth/login', { username: 'uji-korban', password: `tebakan-${i}` })))
  assert.equal(guesses.filter(({ status }) => status === 401).length, 5)
  assert.equal(guesses.filter(({ status }) => status === 429).length, 7)
})
