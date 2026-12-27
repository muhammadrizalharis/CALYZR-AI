/** Statistik teks: jumlah kata, kalimat, dan kata yang paling sering muncul. */
import { keywords, sentences, words } from '../../knowledge/words.ts'

const WORDS_PER_MINUTE = 200

export interface TextStatistics {
  characters: number
  words: number
  uniqueWords: number
  sentences: number
  paragraphs: number
  wordsPerSentence: number
  readingMinutes: number
  frequent: [word: string, count: number][]
}

export function statistics(text: string): TextStatistics {
  const all = words(text)
  const sentenceCount = sentences(text).length
  const counts = new Map<string, number>()
  for (const word of keywords(text)) if (!/\d/.test(word)) counts.set(word, (counts.get(word) ?? 0) + 1)
  return {
    characters: [...text].length,
    words: all.length,
    uniqueWords: new Set(all).size,
    sentences: sentenceCount,
    paragraphs: text.split(/\n\s*\n/).filter((part) => part.trim()).length,
    wordsPerSentence: sentenceCount ? all.length / sentenceCount : 0,
    readingMinutes: Math.max(1, Math.round(all.length / WORDS_PER_MINUTE)),
    frequent: [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8),
  }
}
