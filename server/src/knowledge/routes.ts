/** Catatan pengguna dan pencariannya. */
import type { NoteMatch } from '../../../shared/api.ts'
import { prose, text } from '../base/fields.ts'
import { route, type Route } from '../base/http.ts'
import { Limiter } from '../base/limiter.ts'
import { HttpError } from '../base/reply.ts'
import { MAX_BODY, type Notes } from './notes.ts'

export function noteRoutes(notes: Notes): Route[] {
  const searches = new Limiter(60, 1)
  const body = { title: text('Judul', { max: 120 }), body: prose('Isi catatan', { max: MAX_BODY }) }

  return [
    route({
      method: 'GET',
      path: '/api/notes',
      access: 'user',
      summary: 'Daftar catatan tanpa isinya.',
      handle: ({ user }) => notes.list(user.id),
    }),
    route({
      method: 'POST',
      path: '/api/notes',
      access: 'user',
      summary: 'Tulis catatan baru.',
      body,
      handle: ({ user, body: note }) => notes.create(user.id, note.title, note.body),
    }),
    route({
      method: 'GET',
      path: '/api/notes/search',
      access: 'user',
      summary: 'Cari di catatan sendiri. Hasil diurutkan dari yang paling cocok.',
      query: { q: text('Pencarian', { max: 200 }) },
      handle({ user, query }): NoteMatch[] {
        if (!searches.take(String(user.id))) throw new HttpError(429, 'Terlalu banyak pencarian. Tunggu sebentar.')
        return notes.search(user.id, query.q, 10)
          .map(({ noteId, title, text: excerpt, score }) => ({ note_id: noteId, title, excerpt, score }))
      },
    }),
    route({
      method: 'GET',
      path: '/api/notes/:id',
      access: 'user',
      summary: 'Satu catatan.',
      handle: ({ user, params }) => notes.find(user.id, params.id),
    }),
    route({
      method: 'PUT',
      path: '/api/notes/:id',
      access: 'user',
      summary: 'Ubah catatan.',
      body,
      handle: ({ user, params, body: note }) => notes.update(user.id, params.id, note.title, note.body),
    }),
    route({
      method: 'DELETE',
      path: '/api/notes/:id',
      access: 'user',
      summary: 'Hapus catatan.',
      handle: ({ user, params }) => notes.remove(user.id, params.id),
    }),
  ]
}
