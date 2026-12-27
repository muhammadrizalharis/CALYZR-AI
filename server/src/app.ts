/** Merakit aplikasi dari bagian dasar dan fitur-fiturnya. */
import { readFileSync } from 'node:fs'
import type { Server } from 'node:http'
import { Database } from './base/database.ts'
import { createApp, route, type Route } from './base/http.ts'
import { authRoutes } from './base/routes/auth.ts'
import { manageRoutes } from './base/routes/manage.ts'
import { Assets } from './base/static.ts'
import { closeInterrupted, emptyOldTrash } from './chat/chats.ts'
import { creditRoutes } from './chat/manage.ts'
import { Replies } from './chat/replies.ts'
import { chatRoutes } from './chat/routes.ts'
import { Notes } from './knowledge/notes.ts'
import { noteRoutes } from './knowledge/routes.ts'
import { builtin } from './providers/builtin/index.ts'
import { ollama } from './providers/ollama.ts'
import { Registry } from './providers/registry.ts'
import { reportRoutes } from './reports/routes.ts'
import type { Settings } from './settings.ts'

const schema = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8')

export const openDatabase = (path: string) => new Database(path, schema('base/schema.sql'), schema('schema.sql'))

export interface App {
  server: Server
  db: Database
  routes: Route[]
  close(): void
}

export function build(settings: Settings): App {
  const db = openDatabase(settings.databasePath)
  const registry = new Registry([
    builtin(settings.wordDelay),
    ...(settings.ollamaUrl ? [ollama(settings.ollamaUrl, settings.ollamaCredits)] : []),
  ])
  const notes = new Notes(db)
  const replies = new Replies(db, notes)
  const stopReplies = (userId: number) => replies.stopAll(userId)

  const routes = [
    route({
      method: 'GET',
      path: '/api/health',
      access: 'public',
      summary: 'Tanda bahwa aplikasi berjalan.',
      handle: () => ({ ok: true }),
    }),
    ...authRoutes(db, settings, stopReplies),
    ...chatRoutes(db, registry, replies),
    ...noteRoutes(notes),
    ...reportRoutes(db),
    ...manageRoutes(db, stopReplies),
    ...creditRoutes(db),
  ]

  closeInterrupted(db)
  emptyOldTrash(db)
  const hourly = setInterval(() => emptyOldTrash(db), 3_600_000).unref()

  const server = createApp({ settings, db, routes, assets: new Assets(settings.assetsPath) })
  return {
    server,
    db,
    routes,
    close() {
      clearInterval(hourly)
      replies.stopAll()
      // Basis data ditutup setelah jawaban yang dihentikan sempat disimpan.
      server.close(() => db.close())
      server.closeIdleConnections()
    },
  }
}
