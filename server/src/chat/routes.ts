/** Percakapan, jawaban mengalir, dan sampah. */
import type { ChatSummary } from '../../../shared/api.ts'
import type { Database } from '../base/database.ts'
import { optional, prose, text, toggle } from '../base/fields.ts'
import { route, type Route } from '../base/http.ts'
import { Limiter } from '../base/limiter.ts'
import { download, events, HttpError } from '../base/reply.ts'
import type { Registry } from '../providers/registry.ts'
import { createChat, deleteChat, findChat, listChats, moveToTrash, readChat, restoreChat, updateChat } from './chats.ts'
import { creditsOf } from './credits.ts'
import { toMarkdown } from './export.ts'
import type { Replies } from './replies.ts'

export function chatRoutes(db: Database, registry: Registry, replies: Replies): Route[] {
  const questions = new Limiter(30, 1)

  /** Percakapan orang lain dan yang tidak ada dijawab sama. */
  function own(userId: number, id: number, trashed: boolean): ChatSummary {
    const chat = findChat(db, userId, id)
    if (!chat || (chat.deleted_at !== null) !== trashed) throw new HttpError(404, 'Percakapan tidak ditemukan.')
    return chat
  }

  return [
    route({
      method: 'GET',
      path: '/api/models',
      access: 'user',
      summary: 'Model yang bisa dipakai, dan penyedia yang sedang tidak bisa dihubungi.',
      handle: () => registry.list(),
    }),
    route({
      method: 'GET',
      path: '/api/credits',
      access: 'user',
      summary: 'Jatah kredit hari ini.',
      handle: ({ user }) => creditsOf(db, user.id),
    }),
    route({
      method: 'GET',
      path: '/api/chats',
      access: 'user',
      summary: 'Daftar percakapan. `q` mencari di judul dan isi, `trash` menampilkan isi sampah.',
      query: { q: optional(text('Pencarian', { min: 0, max: 100 })), trash: optional(toggle('Sampah')) },
      handle: ({ user, query }) => listChats(db, user.id, query.q, query.trash),
    }),
    route({
      method: 'POST',
      path: '/api/chats',
      access: 'user',
      summary: 'Buat percakapan. Bila ada yang masih kosong, yang itu dipakai lagi.',
      handle: ({ user }) => createChat(db, user.id),
    }),
    route({
      method: 'GET',
      path: '/api/chats/:id',
      access: 'user',
      summary: 'Satu percakapan beserta pesannya.',
      handle: ({ user, params }) => readChat(db, own(user.id, params.id, false)),
    }),
    route({
      method: 'PUT',
      path: '/api/chats/:id',
      access: 'user',
      summary: 'Ganti nama atau sematkan.',
      body: { title: text('Judul', { max: 100 }), pinned: toggle('Sematkan') },
      handle({ user, params, body }) {
        updateChat(db, own(user.id, params.id, false).id, body.title, body.pinned)
        return findChat(db, user.id, params.id)
      },
    }),
    route({
      method: 'POST',
      path: '/api/chats/:id/messages',
      access: 'user',
      summary: 'Kirim pertanyaan. Jawabannya mengalir sebagai `text/event-stream`: `start`, beberapa `text`, lalu `end`.',
      body: {
        text: prose('Pertanyaan', { max: 12_000 }),
        model: text('Model', { max: 200 }),
        use_notes: toggle('Pakai catatan'),
      },
      async handle({ user, params, body, signal }) {
        own(user.id, params.id, false)
        if (!questions.take(String(user.id))) throw new HttpError(429, 'Terlalu cepat. Tunggu sebentar lalu coba lagi.')
        const target = await registry.find(body.model)
        if (!target) throw new HttpError(422, 'Model itu tidak tersedia.')
        const chat = own(user.id, params.id, false)
        return events(replies.start({ userId: user.id, chat, question: body.text, useNotes: body.use_notes, target, signal }))
      },
    }),
    route({
      method: 'POST',
      path: '/api/chats/:id/stop',
      access: 'user',
      summary: 'Hentikan jawaban yang sedang berjalan. Pekerjaannya di server ikut berhenti.',
      handle: ({ user, params }) => ({ stopped: replies.stop(own(user.id, params.id, false).id) }),
    }),
    route({
      method: 'GET',
      path: '/api/chats/:id/export',
      access: 'user',
      summary: 'Unduh sebagai Markdown.',
      handle({ user, params }) {
        const chat = readChat(db, own(user.id, params.id, false))
        return download(`percakapan-${chat.id}.md`, 'text/markdown', toMarkdown(chat))
      },
    }),
    route({
      method: 'DELETE',
      path: '/api/chats/:id',
      access: 'user',
      summary: 'Pindahkan ke sampah. Dihapus sungguhan setelah 30 hari.',
      handle({ user, params }) {
        const chat = own(user.id, params.id, false)
        replies.stop(chat.id)
        moveToTrash(db, chat.id)
      },
    }),
    route({
      method: 'POST',
      path: '/api/trash/:id/restore',
      access: 'user',
      summary: 'Pulihkan percakapan dari sampah.',
      handle({ user, params }) {
        restoreChat(db, own(user.id, params.id, true).id)
        return findChat(db, user.id, params.id)
      },
    }),
    route({
      method: 'DELETE',
      path: '/api/trash/:id',
      access: 'user',
      summary: 'Hapus selamanya dari sampah.',
      handle: ({ user, params }) => deleteChat(db, own(user.id, params.id, true).id),
    }),
  ]
}
