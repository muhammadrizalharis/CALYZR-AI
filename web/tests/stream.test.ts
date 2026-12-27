import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Message } from '../../shared/api.ts'
import { mergeMessages, readEvents } from '../src/chat/stream.ts'

function stream(bytes: Uint8Array, size: number): ReadableStream<Uint8Array> {
  let at = 0
  return new ReadableStream({
    pull(controller) {
      if (at >= bytes.length) return controller.close()
      controller.enqueue(bytes.subarray(at, (at += size)))
    },
  })
}

test('kejadian dirangkai lagi walau terpotong di mana pun', async () => {
  const sent = [{ type: 'text', text: 'baris\n\nbaru é 👋' }, { type: 'text', text: 'akhir' }]
  const bytes = new TextEncoder().encode(sent.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(''))
  for (const size of [1, 7, bytes.length]) assert.deepEqual(await Array.fromAsync(readEvents(stream(bytes, size))), sent)
})

test('berhenti membaca membatalkan aliran', async () => {
  let cancelled = false
  const endless = new ReadableStream<Uint8Array>({
    pull: (controller) => controller.enqueue(new TextEncoder().encode('data: {"type":"text","text":"x"}\n\n')),
    cancel: () => void (cancelled = true),
  })
  for await (const _event of readEvents(endless)) break
  assert.ok(cancelled)
})

test('pesan yang mengalir digabung tanpa ada yang dobel', () => {
  const message = (id: number, status: Message['status'], content = ''): Message =>
    ({ id, role: 'user', content, model: null, status, sources: [], created_at: 0 })
  const live = { question: message(3, 'done'), answer: message(4, 'running', 'sebagian') }
  const ids = (messages: Message[]) => messages.map(({ id }) => id)
  assert.deepEqual(ids(mergeMessages([message(1, 'done'), message(2, 'done')], live)), [1, 2, 3, 4])
  const midway = mergeMessages([message(1, 'done'), message(3, 'done'), message(4, 'running')], live)
  assert.deepEqual([ids(midway), midway.at(-1)!.content], [[1, 3, 4], 'sebagian'])
  const saved = [message(3, 'done'), message(4, 'done', 'lengkap'), message(5, 'done')]
  assert.equal(mergeMessages(saved, live), saved)
  assert.equal(mergeMessages(saved, undefined), saved)
})
