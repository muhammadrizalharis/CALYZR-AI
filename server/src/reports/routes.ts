import type { Database } from '../base/database.ts'
import { integer, optional, toggle } from '../base/fields.ts'
import { route, type Route } from '../base/http.ts'
import { download, HttpError } from '../base/reply.ts'
import { report, reportCsv } from './usage.ts'

export function reportRoutes(db: Database): Route[] {
  const days = integer('Jumlah hari', 1, 90)
  return [
    route({
      method: 'GET',
      path: '/api/usage',
      access: 'user',
      summary: 'Pemakaian kredit. `all` menampilkan semua orang dan khusus admin.',
      query: { days, all: optional(toggle('Semua')) },
      handle({ user, query }) {
        if (query.all && user.role !== 'admin') throw new HttpError(403, 'Laporan semua orang khusus admin.')
        return report(db, query.days, query.all ? null : user.id)
      },
    }),
    route({
      method: 'GET',
      path: '/api/usage/csv',
      access: 'admin',
      summary: 'Unduh pemakaian semua orang sebagai CSV.',
      query: { days },
      handle: ({ query }) => download('pemakaian.csv', 'text/csv', reportCsv(db, query.days)),
    }),
  ]
}
