/** Menjawab dengan mengutip kalimat dari catatan. Tidak ada kalimat yang dikarang. */
import { sentences, terms } from '../../knowledge/words.ts'
import type { Passage } from '../provider.ts'

const MAX_QUOTES = 3

export function quoteNotes(question: string, passages: Passage[]): string | null {
  const wanted = new Set(terms(question))
  const candidates = passages.flatMap((passage, rank) =>
    sentences(passage.text).map((sentence) => {
      const inTitle = terms(passage.title).filter((term) => wanted.has(term)).length
      const matched = new Set(terms(sentence).filter((term) => wanted.has(term))).size
      return { sentence, number: rank + 1, matched, score: matched + inTitle * 0.5 - rank * 0.1 }
    }),
  )
  const best = candidates.filter(({ matched }) => matched > 0).sort((a, b) => b.score - a.score)
  const quotes = best.filter(({ score }) => score >= best[0]!.score * 0.7).slice(0, MAX_QUOTES)
  if (!quotes.length) return null
  return `Dari catatan Anda:\n\n${quotes.map(({ sentence, number }) => `- ${sentence.replace(/^[-*#>\s]+/, '')} [${number}]`).join('\n')}`
}
