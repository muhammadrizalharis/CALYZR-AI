/** Catatan pengguna dan pencariannya. */
import type { Note, NoteSummary } from '../../../shared/api.ts'
import type { Database } from '../base/database.ts'
import { HttpError } from '../base/reply.ts'
import { SearchIndex, type Document, type Hit } from './bm25.ts'

export const MAX_BODY = 20_000
export const MAX_NOTES = 200
/** Batas seluruh catatan satu orang, supaya indeksnya cepat dibuat dan muat di memori. */
export const MAX_TOTAL = 300_000
const CACHED_INDEXES = 10

const SUMMARY = 'id, title, length(body) AS size, updated_at'

export class Notes {
  readonly #db: Database
  /** Indeks orang yang baru saja mencari. Yang paling lama tidak dipakai dibuang lebih dulu. */
  readonly #indexes = new Map<number, SearchIndex>()

  constructor(db: Database) {
    this.#db = db
  }

  list(userId: number): NoteSummary[] {
    return this.#db.all(`SELECT ${SUMMARY} FROM notes WHERE user_id = ? ORDER BY updated_at DESC, id DESC`, userId)
  }

  find(userId: number, id: number): Note {
    const note = this.#db.get<Note>(`SELECT ${SUMMARY}, body FROM notes WHERE id = ? AND user_id = ?`, id, userId)
    if (!note) throw new HttpError(404, 'Catatan tidak ditemukan.')
    return note
  }

  #requireSpace(userId: number, added: number, replaced = 0): void {
    const { total } = this.#db.get<{ total: number }>(
      'SELECT coalesce(sum(length(body)), 0) AS total FROM notes WHERE user_id = ?', userId,
    )!
    if (total - replaced + added > MAX_TOTAL) throw new HttpError(409, 'Seluruh catatan Anda sudah mencapai batas 300.000 huruf.')
  }

  create(userId: number, title: string, body: string): Note {
    if (this.list(userId).length >= MAX_NOTES) throw new HttpError(409, `Paling banyak ${MAX_NOTES} catatan.`)
    this.#requireSpace(userId, body.length)
    const id = this.#db.insert(
      'INSERT INTO notes (user_id, title, body, updated_at) VALUES (?, ?, ?, ?)', userId, title, body, Date.now(),
    )
    this.#indexes.delete(userId)
    return this.find(userId, id)
  }

  update(userId: number, id: number, title: string, body: string): Note {
    this.#requireSpace(userId, body.length, this.find(userId, id).size)
    this.#db.run('UPDATE notes SET title = ?, body = ?, updated_at = ? WHERE id = ?', title, body, Date.now(), id)
    this.#indexes.delete(userId)
    return this.find(userId, id)
  }

  remove(userId: number, id: number): void {
    this.find(userId, id)
    this.#db.run('DELETE FROM notes WHERE id = ?', id)
    this.#indexes.delete(userId)
  }

  search(userId: number, query: string, limit: number): Hit[] {
    const index = this.#indexes.get(userId)
      ?? new SearchIndex(this.#db.all<Document>('SELECT id, title, body FROM notes WHERE user_id = ?', userId))
    this.#indexes.delete(userId)
    this.#indexes.set(userId, index)
    if (this.#indexes.size > CACHED_INDEXES) this.#indexes.delete(this.#indexes.keys().next().value!)
    return index.search(query, limit)
  }
}
