/** Bentuk data chat, catatan, jatah, dan laporan. Dipakai server dan tampilan. */
export interface Model {
  id: string
  name: string
  description: string
  /** Nama penyedianya, misalnya "Bawaan" atau "Ollama". */
  provider: string
  /** false berarti jawabannya berasal dari aturan tetap, bukan model bahasa. */
  language_model: boolean
  /** Kredit yang dipakai tiap pertanyaan. */
  credits: number
  example?: string
}

export interface ModelList {
  models: Model[]
  /** Penyedia yang diatur tetapi sedang tidak bisa dihubungi. */
  unreachable: string[]
}

export interface ChatSummary {
  id: number
  title: string
  pinned: boolean
  updated_at: number
  deleted_at: number | null
}

export interface Source {
  number: number
  note_id: number
  title: string
}

export type MessageStatus = 'running' | 'done' | 'stopped' | 'failed'

export interface Message {
  id: number
  role: 'user' | 'assistant'
  content: string
  model: string | null
  status: MessageStatus
  sources: Source[]
  created_at: number
}

export interface Chat extends ChatSummary {
  messages: Message[]
}

export interface Credits {
  daily: number
  used: number
}

export type ReplyEvent =
  | { type: 'start'; question: Message; answer: Message; title: string }
  | { type: 'text'; text: string }
  | { type: 'end'; answer: Message; credits: Credits; error?: string }

export interface NoteSummary {
  id: number
  title: string
  size: number
  updated_at: number
}

export interface Note extends NoteSummary {
  body: string
}

export interface NoteMatch {
  note_id: number
  title: string
  excerpt: string
  score: number
}

export interface UserCredits extends Credits {
  id: number
  username: string
  name: string
  /** true bila jatahnya diatur khusus untuk orang ini. */
  custom: boolean
}

export interface UsageRow {
  label: string
  questions: number
  credits: number
}

export interface UsageReport {
  days: UsageRow[]
  models: UsageRow[]
  /** Hanya diisi untuk admin yang meminta laporan semua orang. */
  users: UsageRow[]
}
