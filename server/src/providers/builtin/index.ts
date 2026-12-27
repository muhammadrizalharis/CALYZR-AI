/**
 * Penyedia bawaan: berjalan tanpa internet dan tanpa model bahasa. Jawabannya dihitung dengan aturan tetap,
 * lalu dikirim kata demi kata supaya tampilannya sama dengan penyedia lain.
 */
import { setTimeout as wait } from 'node:timers/promises'
import type { Provider } from '../provider.ts'
import { ASSISTANTS } from './assistants.ts'

export function builtin(wordDelay: number): Provider {
  return {
    id: 'bawaan',
    name: 'Bawaan',
    languageModel: false,
    credits: 1,
    models: async () => ASSISTANTS.map(({ id, name, description, example }) => ({ id, name, description, example })),

    async *reply({ model, turns, passages, signal }) {
      const assistant = ASSISTANTS.find(({ id }) => id === model)!
      const answer = assistant.answer(turns.at(-1)!.content, passages) ?? assistant.help
      for (const [word] of answer.matchAll(/\s*\S+/g)) {
        signal.throwIfAborted()
        if (wordDelay) await wait(wordDelay, undefined, { signal })
        yield word
      }
    },
  }
}
