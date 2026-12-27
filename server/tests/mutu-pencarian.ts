/** Ukuran mutu pencarian pada contoh kecil. Jalankan `npm run mutu` untuk melihat tabelnya. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { SearchIndex, type Document } from '../src/knowledge/bm25.ts'
import { words } from '../src/knowledge/words.ts'

interface Example {
  notes: Document[]
  questions: { text: string; note: number }[]
}

const { notes, questions }: Example = JSON.parse(readFileSync(new URL('data/pencarian.json', import.meta.url), 'utf8'))

/** Cara mencari menerima pertanyaan dan mengembalikan nomor catatan dari yang paling cocok. */
type Method = (question: string) => number[]

const index = new SearchIndex(notes)
const bm25: Method = (question) => [...new Set(index.search(question, 50).map(({ noteId }) => noteId))]

/** Pembanding: hitung saja berapa kali kata di pertanyaan muncul. */
const countWords: Method = (question) => {
  const wanted = new Set(words(question))
  return notes
    .map(({ id, title, body }) => ({ id, count: words(`${title} ${body}`).filter((word) => wanted.has(word)).length }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ id }) => id)
}

export interface Quality {
  first: number
  topThree: number
  meanReciprocalRank: number
  missed: string[]
}

function measure(method: Method): Quality {
  const ranks = questions.map(({ text, note }) => ({ text, rank: method(text).indexOf(note) + 1 }))
  const share = (fits: (rank: number) => boolean) => ranks.filter(({ rank }) => rank > 0 && fits(rank)).length / ranks.length
  return {
    first: share((rank) => rank === 1),
    topThree: share((rank) => rank <= 3),
    meanReciprocalRank: ranks.reduce((sum, { rank }) => sum + (rank && 1 / rank), 0) / ranks.length,
    missed: ranks.filter(({ rank }) => rank !== 1).map(({ text, rank }) => `${text} (urutan ${rank || 'tidak ada'})`),
  }
}

export const quality = { 'hitung-kata': measure(countWords), bm25: measure(bm25) }

/** Tabel yang juga ditulis di docs/PENCARIAN.md. */
export const table = [
  'cara         urutan 1  tiga besar  MRR',
  ...Object.entries(quality).map(([name, { first, topThree, meanReciprocalRank }]) =>
    [name.padEnd(12), `${Math.round(first * 100)}%`.padEnd(9), `${Math.round(topThree * 100)}%`.padEnd(11), meanReciprocalRank.toFixed(2)].join(' ')),
].join('\n')

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(`${notes.length} catatan, ${questions.length} pertanyaan\n\n${table}\n\nBM25 meleset pada:`)
  for (const question of quality.bm25.missed) console.log(`- ${question}`)
}
