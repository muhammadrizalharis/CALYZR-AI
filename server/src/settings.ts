/** Pengaturan aplikasi. Penjelasan tiap variabel ada di docs/PENGATURAN.md. */
import { address, baseSettings, number, type BaseSettings, type Env } from './base/settings.ts'

export interface Settings extends BaseSettings {
  /** Jeda antarkata pada jawaban penyedia bawaan, dalam milidetik. */
  wordDelay: number
  ollamaUrl: string | null
  ollamaCredits: number
}

export function loadSettings(env: Env = process.env): Settings {
  return {
    ...baseSettings('calyzr', env),
    wordDelay: number(env, 'WORD_DELAY_MS', 20, 0, 1000),
    ollamaUrl: address(env, 'OLLAMA_URL'),
    ollamaCredits: number(env, 'OLLAMA_CREDITS', 5, 1, 1000),
  }
}
