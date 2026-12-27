/**
 * Ringkasan dengan memilih kalimat, bukan menulis kalimat baru. Kalimat yang banyak berbagi kata penting
 * dengan kalimat lain dianggap mewakili teks, memakai perhitungan yang sama dengan TextRank.
 */
import { sentences, terms } from '../../knowledge/words.ts'

const MAX_SENTENCES = 250
const DAMPING = 0.85
const ROUNDS = 30

/** Dibagi panjangnya, supaya kalimat panjang tidak menang hanya karena katanya banyak. */
function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size < 2 || b.size < 2) return 0
  let shared = 0
  for (const term of a) if (b.has(term)) shared++
  return shared / (Math.log(a.size) + Math.log(b.size))
}

export function rankSentences(all: string[]): number[] {
  const sets = all.map((sentence) => new Set(terms(sentence)))
  const links = sets.map((a, i) => sets.map((b, j) => (i === j ? 0 : similarity(a, b))))
  const totals = links.map((row) => row.reduce((sum, weight) => sum + weight, 0))
  let scores = all.map(() => 1)
  for (let round = 0; round < ROUNDS; round++) {
    const shares = scores.map((score, j) => (totals[j] ? score / totals[j]! : 0))
    scores = links.map((row) => 1 - DAMPING + DAMPING * row.reduce((sum, weight, j) => sum + weight * shares[j]!, 0))
  }
  return scores
}

/** Kalimat terpilih dalam urutan aslinya. Kira-kira seperempat teks, paling sedikit satu dan paling banyak tujuh. */
export function summarize(text: string): { chosen: string[]; total: number } {
  const all = sentences(text).slice(0, MAX_SENTENCES)
  const count = Math.min(7, Math.max(1, Math.round(all.length / 4)))
  const scores = rankSentences(all)
  const chosen = all
    .map((sentence, i) => ({ sentence, i, score: scores[i]! }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, count)
    .sort((a, b) => a.i - b.i)
    .map(({ sentence }) => sentence)
  return { chosen, total: all.length }
}
