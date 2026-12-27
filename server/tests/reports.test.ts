import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { UsageReport } from '../../shared/api.ts'
import { today } from '../src/chat/credits.ts'
import { send, start } from './help.ts'

test('laporan sendiri, laporan semua orang, dan CSV', async (t) => {
  const app = await start(t)
  const [admin, ani] = [await app.signIn('kepala', 'admin'), await app.signIn('ani')]
  app.db.run("UPDATE users SET name = '=HYPERLINK(1)' WHERE username = 'ani'")
  await ani.askAll('1 + 1')
  await ani.askAll('2 + 2', 'bawaan/hitung')
  await admin.askAll('3 + 3')

  const own = (await ani.get<UsageReport>('/usage?days=7')).body
  assert.equal(own.days.length, 7)
  assert.deepEqual(own.days.at(-1), { label: today(), questions: 2, credits: 2 })
  assert.deepEqual(own.days[0]!.credits, 0)
  assert.deepEqual(own.models.map(({ label }) => label).sort(), ['bawaan/hitung', 'bawaan/serbaguna'])
  assert.deepEqual(own.users, [])

  assert.equal((await ani.get('/usage?days=7&all=true')).status, 403)
  const all = (await admin.get<UsageReport>('/usage?days=7&all=true')).body
  assert.deepEqual(all.users.map(({ label, credits }) => [label, credits]), [['ani', 2], ['kepala', 1]])
  for (const days of ['0', '91', 'x', '']) assert.equal((await ani.get(`/usage?days=${days}`)).status, 422, days)

  const csv = await send(app.port, { path: '/api/usage/csv?days=7', headers: { Cookie: admin.cookie } })
  assert.match(String(csv.headers['content-type']), /^text\/csv/)
  assert.ok(csv.body.includes(`${today()},ani,'=HYPERLINK(1),bawaan/hitung,1,1\r\n`))
})

test('menghapus percakapan tidak mengembalikan jatah', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { chatId } = await ani.askAll('1 + 1')
  await ani.remove(`/chats/${chatId}`)
  await ani.remove(`/trash/${chatId}`)
  assert.equal((await ani.get('/credits')).body.used, 1)
})
