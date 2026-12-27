/** Bentuk data dasar yang dikirim server dan dipakai tampilan. */
export type Role = 'user' | 'admin'

export interface User {
  id: number
  username: string
  name: string
  role: Role
  active: boolean
  created_at: number
}

export interface AuditEntry {
  id: number
  at: number
  actor: string
  action: string
  detail: string
}
