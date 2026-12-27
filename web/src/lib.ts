/** Jalur API milik ruang kerja: percakapan, catatan, jatah, dan laporan. */
import type {
  Chat, ChatSummary, Credits, ModelList, Note, NoteMatch, NoteSummary, UsageReport, UserCredits,
} from '../../shared/api.ts'
import { request, send } from './base/api.ts'

const query = (values: Record<string, string>) => new URLSearchParams(values).toString()

export const api = {
  models: () => request<ModelList>('/models'),
  credits: () => request<Credits>('/credits'),
  chats: (q: string) => request<ChatSummary[]>(`/chats?${query({ q })}`),
  trash: () => request<ChatSummary[]>('/chats?trash=true'),
  chat: (id: number) => request<Chat>(`/chats/${id}`),
  createChat: () => request<ChatSummary>('/chats', 'POST'),
  updateChat: (id: number, title: string, pinned: boolean) => request<ChatSummary>(`/chats/${id}`, 'PUT', { title, pinned }),
  trashChat: (id: number) => request(`/chats/${id}`, 'DELETE'),
  restoreChat: (id: number) => request(`/trash/${id}/restore`, 'POST'),
  deleteChat: (id: number) => request(`/trash/${id}`, 'DELETE'),
  ask: (id: number, text: string, model: string, useNotes: boolean) =>
    send(`/chats/${id}/messages`, 'POST', { text, model, use_notes: useNotes }),
  stop: (id: number) => request(`/chats/${id}/stop`, 'POST'),

  notes: () => request<NoteSummary[]>('/notes'),
  note: (id: number) => request<Note>(`/notes/${id}`),
  saveNote: (id: number | null, title: string, body: string) =>
    request<Note>(id === null ? '/notes' : `/notes/${id}`, id === null ? 'POST' : 'PUT', { title, body }),
  deleteNote: (id: number) => request(`/notes/${id}`, 'DELETE'),
  searchNotes: (q: string) => request<NoteMatch[]>(`/notes/search?${query({ q })}`),

  usage: (days: number, all: boolean) => request<UsageReport>(`/usage?${query({ days: String(days), all: String(all) })}`),
  allowances: () => request<{ daily: number; users: UserCredits[] }>('/manage/credits'),
  setDefaultDaily: (daily: number) => request('/manage/credits', 'PUT', { daily }),
  setDaily: (id: number, daily: number | null) => request(`/manage/credits/${id}`, 'PUT', { daily }),
}
