/** Pencarian peringkat BM25. Cara kerjanya dijelaskan di docs/PENCARIAN.md. */
import type { Passage } from '../providers/provider.ts'
import { terms } from './words.ts'

/** Seberapa cepat kata yang berulang berhenti menambah nilai. */
const K1 = 1.2
/** Seberapa besar potongan yang panjang dikurangi nilainya. */
const B = 0.75
/** Kata di judul dihitung sebanyak ini. */
const TITLE_WEIGHT = 2
const PASSAGE_LENGTH = 700

export interface Document {
  id: number
  title: string
  body: string
}

export interface Hit extends Passage {
  score: number
}

/** Gabungkan paragraf yang berdekatan sampai sekitar 700 huruf. Paragraf yang lebih panjang dipotong. */
export function splitPassages(body: string): string[] {
  const passages: string[] = []
  let current = ''
  for (const paragraph of body.split(/\n{2,}/)) {
    for (let start = 0; start < paragraph.length;) {
      let end = Math.min(start + PASSAGE_LENGTH, paragraph.length)
      const space = paragraph.lastIndexOf(' ', end)
      if (end < paragraph.length && space > start) end = space
      const piece = paragraph.slice(start, end).trim()
      if (current && current.length + piece.length > PASSAGE_LENGTH) {
        passages.push(current)
        current = ''
      }
      if (piece) current += (current && '\n\n') + piece
      start = end
    }
  }
  return current ? [...passages, current] : passages
}

export class SearchIndex {
  readonly #passages: (Passage & { length: number })[] = []
  /** Kata -> [nomor potongan, jumlah kemunculan, nomor potongan, jumlah, ...]. Dibuat rata supaya hemat memori. */
  readonly #postings = new Map<string, number[]>()
  readonly #averageLength: number

  constructor(documents: Document[]) {
    for (const { id, title, body } of documents) {
      const titleTerms = terms(title)
      for (const text of splitPassages(body)) {
        const number = this.#passages.length
        const counted = terms(text)
        for (let i = 0; i < TITLE_WEIGHT; i++) counted.push(...titleTerms)
        this.#passages.push({ noteId: id, title, text, length: counted.length })
        for (const term of counted) {
          const posting = this.#postings.get(term)
          if (!posting) this.#postings.set(term, [number, 1])
          else if (posting.at(-2) === number) posting[posting.length - 1]!++
          else posting.push(number, 1)
        }
      }
    }
    this.#averageLength = this.#passages.reduce((sum, { length }) => sum + length, 0) / this.#passages.length || 1
  }

  search(query: string, limit: number): Hit[] {
    const scores = new Map<number, number>()
    for (const term of new Set(terms(query))) {
      const posting = this.#postings.get(term)
      if (!posting) continue
      // Kata yang jarang muncul lebih berharga daripada kata yang ada di mana-mana.
      const found = posting.length / 2
      const rarity = Math.log(1 + (this.#passages.length - found + 0.5) / (found + 0.5))
      for (let i = 0; i < posting.length; i += 2) {
        const [number, count] = [posting[i]!, posting[i + 1]!]
        const relativeLength = this.#passages[number]!.length / this.#averageLength
        const weight = (count * (K1 + 1)) / (count + K1 * (1 - B + B * relativeLength))
        scores.set(number, (scores.get(number) ?? 0) + rarity * weight)
      }
    }
    return [...scores]
      .sort(([a, scoreA], [b, scoreB]) => scoreB - scoreA || a - b)
      .slice(0, limit)
      .map(([number, score]) => {
        const { noteId, title, text } = this.#passages[number]!
        return { noteId, title, text, score }
      })
  }
}
