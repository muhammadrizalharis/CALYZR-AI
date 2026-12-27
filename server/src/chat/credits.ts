/** Jatah kredit harian. Hari berganti pukul 00.00 UTC (08.00 WITA). */
import type { Credits, UserCredits } from '../../../shared/api.ts'
import type { Database } from '../base/database.ts'

export const today = () => new Date().toISOString().slice(0, 10)

export function defaultDaily(db: Database): number {
  return db.get<{ daily: number }>('SELECT daily FROM default_allowance')!.daily
}

export function setDefaultDaily(db: Database, daily: number): void {
  db.run('UPDATE default_allowance SET daily = ?', daily)
}

/** `null` mengembalikan orang itu ke jatah bawaan. */
export function setDaily(db: Database, userId: number, daily: number | null): void {
  if (daily === null) db.run('DELETE FROM allowances WHERE user_id = ?', userId)
  else db.run('INSERT INTO allowances (user_id, daily) VALUES (?, ?) ON CONFLICT DO UPDATE SET daily = excluded.daily', userId, daily)
}

export function listCredits(db: Database): UserCredits[] {
  return db.all<Omit<UserCredits, 'custom'> & { custom: number }>(
    `SELECT u.id, u.username, u.name, coalesce(a.daily, d.daily) AS daily, a.daily IS NOT NULL AS custom,
            coalesce((SELECT sum(credits) FROM usage WHERE user_id = u.id AND day = ?), 0) AS used
     FROM users u CROSS JOIN default_allowance d LEFT JOIN allowances a ON a.user_id = u.id
     ORDER BY u.username`,
    today(),
  ).map((row) => ({ ...row, custom: row.custom === 1 }))
}

export function creditsOf(db: Database, userId: number): Credits {
  return db.get<Credits>(
    `SELECT coalesce(a.daily, d.daily) AS daily,
            coalesce((SELECT sum(credits) FROM usage WHERE user_id = ? AND day = ?), 0) AS used
     FROM default_allowance d LEFT JOIN allowances a ON a.user_id = ?`,
    userId, today(), userId,
  )!
}

/** Potong jatah. Hasilnya false bila sisanya tidak cukup. */
export function charge(db: Database, userId: number, model: string, credits: number): boolean {
  const { daily, used } = creditsOf(db, userId)
  if (used + credits > daily) return false
  db.run(
    `INSERT INTO usage (day, user_id, model, questions, credits) VALUES (?, ?, ?, 1, ?)
     ON CONFLICT DO UPDATE SET questions = questions + 1, credits = credits + excluded.credits`,
    today(), userId, model, credits,
  )
  return true
}

/** Kembalikan jatah untuk pertanyaan yang tidak sempat dijawab sama sekali. */
export function refund(db: Database, userId: number, model: string, credits: number, day: string): void {
  db.run(
    'UPDATE usage SET questions = questions - 1, credits = credits - ? WHERE user_id = ? AND day = ? AND model = ?',
    credits, userId, day, model,
  )
}
