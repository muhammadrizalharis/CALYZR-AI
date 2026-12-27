/** Laporan pemakaian kredit. */
import type { UsageReport, UsageRow } from '../../../shared/api.ts'
import { toCsv } from '../base/csv.ts'
import type { Database } from '../base/database.ts'

const DAY = 86_400_000

/** Laporan satu orang, atau semua orang bila `userId` null. */
export function report(db: Database, days: number, userId: number | null): UsageReport {
  const first = new Date(Date.now() - (days - 1) * DAY).toISOString().slice(0, 10)
  const group = (column: string, order: string) => db.all<UsageRow>(
    `SELECT ${column} AS label, sum(questions) AS questions, sum(credits) AS credits
     FROM usage JOIN users u ON u.id = user_id
     WHERE day >= ? AND (? IS NULL OR user_id = ?) GROUP BY ${column} ORDER BY ${order}`,
    first, userId, userId,
  )
  const used = new Map(group('day', 'day').map((row) => [row.label, row]))
  return {
    // Hari tanpa pemakaian ikut ditampilkan, supaya grafiknya tidak menyesatkan.
    days: Array.from({ length: days }, (_, i) => {
      const label = new Date(Date.parse(first) + i * DAY).toISOString().slice(0, 10)
      return used.get(label) ?? { label, questions: 0, credits: 0 }
    }),
    models: group('model', 'credits DESC'),
    users: userId === null ? group('username', 'credits DESC') : [],
  }
}

export function reportCsv(db: Database, days: number): string {
  const first = new Date(Date.now() - (days - 1) * DAY).toISOString().slice(0, 10)
  const rows = db.all<{ day: string; username: string; name: string; model: string; questions: number; credits: number }>(
    `SELECT day, u.username, u.name, model, questions, credits FROM usage JOIN users u ON u.id = user_id
     WHERE day >= ? ORDER BY day, u.username, model`, first,
  )
  return toCsv(
    ['tanggal', 'pengguna', 'nama', 'model', 'pertanyaan', 'kredit'],
    rows.map(({ day, username, name, model, questions, credits }) => [day, username, name, model, questions, credits]),
  )
}
