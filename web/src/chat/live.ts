/**
 * Jawaban yang sedang mengalir, disimpan di luar komponen supaya tetap berjalan saat halaman berganti.
 * Menutup tab memutus sambungannya, dan server ikut berhenti.
 */
import { useSyncExternalStore } from 'react'
import { api } from '../lib.ts'
import { readEvents, type Exchange } from './stream.ts'

export interface Live extends Exchange {
  running: boolean
  error?: string
}

const answers = new Map<number, Live>()
const listeners = new Set<() => void>()
let settled = 0

function publish(chatId: number, live: Live) {
  answers.set(chatId, live)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useLive = (chatId: number | null) =>
  useSyncExternalStore(subscribe, () => (chatId === null ? undefined : answers.get(chatId)))

/** Naik setiap kali sebuah jawaban mulai atau selesai, sebagai tanda untuk membaca ulang daftar dan jatah. */
export const useSettled = () => useSyncExternalStore(subscribe, () => settled)

/** Selesai begitu server menerima pertanyaannya. Jawabannya dibaca di latar belakang. */
export async function ask(chatId: number, text: string, model: string, useNotes: boolean): Promise<void> {
  const response = await api.ask(chatId, text, model, useNotes)
  const events = readEvents(response.body!)
  const first = (await events.next()).value
  if (first?.type !== 'start') throw new Error('Jawaban server tidak bisa dibaca.')
  let live: Live = { question: first.question, answer: first.answer, running: true }
  settled++
  publish(chatId, live)

  void (async () => {
    try {
      for await (const event of events) {
        if (event.type === 'text') live = { ...live, answer: { ...live.answer, content: live.answer.content + event.text } }
        if (event.type === 'end') live = { ...live, answer: event.answer, running: false, error: event.error }
        if (live.running) publish(chatId, live)
      }
    } catch {
      // Ditangani di bawah: aliran yang putus tidak pernah mengirim `end`.
    }
    if (live.running) {
      live = { ...live, answer: { ...live.answer, status: 'stopped' }, running: false, error: 'Sambungan ke server terputus.' }
    }
    settled++
    publish(chatId, live)
  })()
}
