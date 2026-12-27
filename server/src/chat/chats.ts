/** Percakapan dan pesannya. Setiap pencarian disaring menurut pemilik. */
import type { Chat, ChatSummary, Message, MessageStatus, Source } from '../../../shared/api.ts'
import type { Database } from '../base/database.ts'

export const TRASH_DAYS = 30
const NEW_TITLE = 'Percakapan baru'

type ChatRow = Omit<ChatSummary, 'pinned'> & { pinned: number }
type MessageRow = Omit<Message, 'sources'> & { sources: string }

const COLUMNS = 'id, title, pinned, updated_at, deleted_at'
const toSummary = (row: ChatRow): ChatSummary => ({ ...row, pinned: row.pinned === 1 })
const toMessage = (row: MessageRow): Message => ({ ...row, sources: JSON.parse(row.sources) as Source[] })

/** Judul dari pertanyaan pertama, dipotong di batas kata. */
export function titleFrom(question: string): string {
  const line = question.replace(/\s+/g, ' ').trim()
  if (line.length <= 60) return line
  const cut = line.slice(0, 60)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 20 ? cut.lastIndexOf(' ') : 60)}…`
}

/** Percakapan yang masih kosong dipakai lagi, supaya daftarnya tidak penuh percakapan tanpa isi. */
export function createChat(db: Database, userId: number): ChatSummary {
  const empty = db.get<{ id: number }>(
    'SELECT id FROM chats c WHERE user_id = ? AND deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM messages WHERE chat_id = c.id)',
    userId,
  )
  const id = empty?.id ?? db.insert(
    'INSERT INTO chats (user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?)', userId, NEW_TITLE, Date.now(), Date.now(),
  )
  return findChat(db, userId, id)!
}

export function findChat(db: Database, userId: number, id: number): ChatSummary | null {
  const row = db.get<ChatRow>(`SELECT ${COLUMNS} FROM chats WHERE id = ? AND user_id = ?`, id, userId)
  return row ? toSummary(row) : null
}

export function readChat(db: Database, chat: ChatSummary): Chat {
  const rows = db.all<MessageRow>(
    'SELECT id, role, content, model, status, sources, created_at FROM messages WHERE chat_id = ? ORDER BY id', chat.id,
  )
  return { ...chat, messages: rows.map(toMessage) }
}

/** Cari di judul dan isi pesan. Tanda % dan _ dicari apa adanya. */
export function listChats(db: Database, userId: number, search = '', trash = false): ChatSummary[] {
  const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`
  return db.all<ChatRow>(
    `SELECT ${COLUMNS} FROM chats c
     WHERE user_id = ? AND (deleted_at IS NOT NULL) = ?
       AND (title LIKE ? ESCAPE '\\'
            OR EXISTS (SELECT 1 FROM messages WHERE chat_id = c.id AND content LIKE ? ESCAPE '\\'))
     ORDER BY pinned DESC, updated_at DESC LIMIT 200`,
    userId, trash ? 1 : 0, pattern, pattern,
  ).map(toSummary)
}

export function updateChat(db: Database, id: number, title: string, pinned: boolean): void {
  db.run('UPDATE chats SET title = ?, pinned = ? WHERE id = ?', title, pinned ? 1 : 0, id)
}

export function moveToTrash(db: Database, id: number): void {
  db.run('UPDATE chats SET deleted_at = ?, pinned = 0 WHERE id = ?', Date.now(), id)
}

export function restoreChat(db: Database, id: number): void {
  db.run('UPDATE chats SET deleted_at = NULL WHERE id = ?', id)
}

export function deleteChat(db: Database, id: number): void {
  db.run('DELETE FROM chats WHERE id = ?', id)
}

/** Dijalankan berkala: isi sampah yang sudah lama dihapus sungguhan. */
export function emptyOldTrash(db: Database): void {
  db.run('DELETE FROM chats WHERE deleted_at < ?', Date.now() - TRASH_DAYS * 86_400_000)
}

/** Dijalankan saat mulai: jawaban yang terputus karena aplikasinya mati ditandai berhenti. */
export function closeInterrupted(db: Database): void {
  db.run("UPDATE messages SET status = 'stopped' WHERE status = 'running'")
}

/** Simpan pertanyaan dan tempat kosong untuk jawabannya. Judul diisi dari pertanyaan pertama. */
export function addQuestion(db: Database, chat: ChatSummary, question: string, model: string) {
  const add = (role: Message['role'], content: string, status: MessageStatus): Message => {
    const message = { role, content, status, model: role === 'assistant' ? model : null, created_at: Date.now() }
    const id = db.insert(
      'INSERT INTO messages (chat_id, role, content, model, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      chat.id, role, content, message.model, status, message.created_at,
    )
    return { ...message, id, sources: [] }
  }
  const first = !db.get('SELECT 1 FROM messages WHERE chat_id = ?', chat.id)
  const title = first && chat.title === NEW_TITLE ? titleFrom(question) : chat.title
  db.run('UPDATE chats SET title = ?, updated_at = ? WHERE id = ?', title, Date.now(), chat.id)
  return { question: add('user', question, 'done'), answer: add('assistant', '', 'running'), title }
}

export function saveAnswer(db: Database, answer: Message): void {
  db.run('UPDATE messages SET content = ?, status = ?, sources = ? WHERE id = ?',
    answer.content, answer.status, JSON.stringify(answer.sources), answer.id)
}
