import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AuditEntry, User } from '../../../shared/base.ts'
import { PASSWORD, start } from '../help.ts'

test('pengguna biasa tidak bisa membuka jalur admin', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const admin = await app.signIn('kepala', 'admin')
  for (const { method, path, access } of app.routes.filter((route) => route.access === 'admin')) {
    const target = path.slice('/api'.length).replace(':id', '1')
    assert.equal((await ani.call(method, target)).status, 403, `${method} ${path}`)
    assert.notEqual((await admin.call(method, target)).status, 403, `${method} ${path} (${access})`)
  }
})

test('menonaktifkan akun mengakhiri sesinya', async (t) => {
  const app = await start(t)
  const admin = await app.signIn('kepala', 'admin')
  const ani = await app.signIn('ani')
  const changed = await admin.put<User>(`/manage/users/${ani.user.id}`, { role: 'user', active: false })
  assert.equal(changed.body.active, false)
  assert.equal((await ani.get('/auth/me')).status, 401)
  assert.equal((await ani.post('/auth/login', { username: 'ani', password: PASSWORD })).status, 401)

  await admin.put(`/manage/users/${ani.user.id}`, { role: 'user', active: true })
  assert.equal((await ani.post('/auth/login', { username: 'ani', password: PASSWORD })).status, 200)
})

test('admin aktif terakhir tidak bisa diturunkan atau dinonaktifkan', async (t) => {
  const app = await start(t)
  const admin = await app.signIn('kepala', 'admin')
  const second = await app.signIn('wakil', 'admin')
  assert.equal((await admin.put(`/manage/users/${second.user.id}`, { role: 'admin', active: false })).status, 200)
  assert.equal((await admin.put(`/manage/users/${admin.user.id}`, { role: 'user', active: true })).status, 409)
  assert.equal((await admin.put(`/manage/users/${admin.user.id}`, { role: 'admin', active: false })).status, 409)
  assert.equal((await admin.get('/auth/me')).body.role, 'admin')
})

test('perubahan peran langsung berlaku dan tercatat', async (t) => {
  const app = await start(t)
  const admin = await app.signIn('kepala', 'admin')
  const ani = await app.signIn('ani')
  assert.equal((await admin.put('/manage/users/999', { role: 'user', active: true })).status, 404)
  assert.equal((await admin.put(`/manage/users/${ani.user.id}`, { role: 'pemilik', active: true })).status, 422)
  await admin.put(`/manage/users/${ani.user.id}`, { role: 'admin', active: true })
  assert.equal((await ani.get('/manage/users')).body.length, 2)
  const { body: audit } = await admin.get<AuditEntry[]>('/manage/audit?limit=1')
  assert.deepEqual(audit.map(({ actor, action, detail }) => [actor, action, detail]), [['kepala', 'ubah pengguna', 'ani: admin, aktif']])
})

test('nama yang tidak terdaftar tidak masuk catatan audit', async (t) => {
  const app = await start(t)
  const admin = await app.signIn('kepala', 'admin')
  await app.guest().post('/auth/login', { username: 'sandi-salah-kolom', password: 'salah' })
  await app.guest().post('/auth/login', { username: 'kepala', password: 'salah' })
  const { body: audit } = await admin.get<AuditEntry[]>('/manage/audit')
  assert.deepEqual(audit.filter(({ action }) => action === 'gagal masuk').map(({ actor }) => actor), ['kepala', '(tidak dikenal)'])
})
