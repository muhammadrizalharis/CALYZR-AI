/** Pengaturan jatah kredit. Khusus admin. */
import { findUser } from '../base/accounts.ts'
import { record } from '../base/audit.ts'
import type { Database } from '../base/database.ts'
import { integer, nullable } from '../base/fields.ts'
import { route, type Route } from '../base/http.ts'
import { HttpError } from '../base/reply.ts'
import { defaultDaily, listCredits, setDaily, setDefaultDaily } from './credits.ts'

const daily = integer('Kredit per hari', 0, 100_000)

export function creditRoutes(db: Database): Route[] {
  return [
    route({
      method: 'GET',
      path: '/api/manage/credits',
      access: 'admin',
      summary: 'Jatah bawaan, serta jatah dan pemakaian hari ini tiap orang.',
      handle: () => ({ daily: defaultDaily(db), users: listCredits(db) }),
    }),
    route({
      method: 'PUT',
      path: '/api/manage/credits',
      access: 'admin',
      summary: 'Ubah jatah bawaan. Langsung berlaku.',
      body: { daily },
      handle({ body, user }) {
        setDefaultDaily(db, body.daily)
        record(db, user.username, 'ubah jatah bawaan', `${body.daily} kredit per hari`)
      },
    }),
    route({
      method: 'PUT',
      path: '/api/manage/credits/:id',
      access: 'admin',
      summary: 'Ubah jatah satu orang. `null` mengembalikannya ke jatah bawaan.',
      body: { daily: nullable(daily) },
      handle({ params, body, user: admin }) {
        const user = findUser(db, params.id)
        if (!user) throw new HttpError(404, 'Pengguna tidak ditemukan.')
        setDaily(db, user.id, body.daily)
        record(db, admin.username, 'ubah jatah', `${user.username}: ${body.daily ?? 'bawaan'}`)
      },
    }),
  ]
}
