/** Asisten berbasis aturan. Masing-masing mengerjakan satu hal, dan mengaku bila tidak bisa. */
import type { Passage, ProviderModel } from '../provider.ts'
import { calculate, CalculationError, normalize, readExpression } from './calculate.ts'
import { formatNumber } from './numbers.ts'
import { quoteNotes } from './quote.ts'
import { statistics } from './statistics.ts'
import { summarize } from './summarize.ts'
import { convert, UNIT_NAMES } from './units.ts'

export interface Assistant extends ProviderModel {
  example: string
  /** null berarti pertanyaannya bukan untuk asisten ini. */
  answer(question: string, passages: Passage[]): string | null
  /** Ditampilkan bila `answer` menghasilkan null. */
  help: string
}

const list = (lines: string[]) => lines.map((line) => `- ${line}`).join('\n')

const calculator: Assistant = {
  id: 'hitung',
  name: 'Kalkulator',
  description: 'Menghitung ekspresi matematika.',
  example: 'Hitung 15% dari 2.400.000',
  help: 'Tulis hitungannya, misalnya `(12 + 8) × 3`, `15% dari 2.400.000`, atau `akar(144) + 2^5`.',
  answer(question) {
    const expression = readExpression(question)
    try {
      const result = calculate(expression)
      return `${normalize(expression)} = **${formatNumber(result)}**`
    } catch (error) {
      if (error instanceof CalculationError) return error.message
      throw error
    }
  },
}

const converter: Assistant = {
  id: 'satuan',
  name: 'Pengubah satuan',
  description: 'Mengubah panjang, berat, suhu, dan satuan lain.',
  example: 'Ubah 5 mil ke km',
  help: `Tulis seperti \`10 km ke mil\` atau \`30 celsius ke fahrenheit\`. Satuan yang dikenal:\n\n${list([...UNIT_NAMES, 'suhu (celsius, fahrenheit, kelvin, reamur)'])}`,
  answer(question) {
    const result = convert(question)
    return result && `${result.from} = **${result.to}**`
  },
}

/** Buang perintah di awal, misalnya "Ringkas teks ini:". Sisanya adalah teks yang diolah. */
const withoutCommand = (question: string) =>
  question.replace(/^(?:tolong )?(?:buat )?(?:ringkas(?:an|kan|lah)?|rangkum(?:an|kan|lah)?|statistik|hitung kata)\b[^\n:]{0,40}(?::|\n)/i, '').trim()

const summarizer: Assistant = {
  id: 'ringkas',
  name: 'Peringkas',
  description: 'Memilih kalimat terpenting dari teks panjang.',
  example: 'Ringkas: (tempel teks panjang di sini)',
  help: 'Tempel teks yang berisi paling sedikit empat kalimat. Kalimat yang paling mewakili akan dipilih.',
  answer(question) {
    const { chosen, total } = summarize(withoutCommand(question))
    if (total < 4) return null
    return `${list(chosen)}\n\n*${chosen.length} dari ${total} kalimat, dipilih tanpa mengubah isinya.*`
  },
}

const counter: Assistant = {
  id: 'statistik',
  name: 'Statistik teks',
  description: 'Menghitung kata, kalimat, dan lama membaca.',
  example: 'Statistik: (tempel teks di sini)',
  help: 'Tempel teks yang ingin dihitung.',
  answer(question) {
    const text = withoutCommand(question)
    const result = statistics(text)
    if (!result.words) return null
    const rows: [string, string][] = [
      ['Kata', formatNumber(result.words)],
      ['Kata berbeda', formatNumber(result.uniqueWords)],
      ['Kalimat', formatNumber(result.sentences)],
      ['Paragraf', formatNumber(result.paragraphs)],
      ['Huruf dan tanda baca', formatNumber(result.characters)],
      ['Kata per kalimat', formatNumber(Math.round(result.wordsPerSentence * 10) / 10)],
      ['Lama membaca', `sekitar ${result.readingMinutes} menit`],
    ]
    const table = ['| Ukuran | Nilai |', '|---|---:|', ...rows.map(([name, value]) => `| ${name} | ${value} |`)].join('\n')
    const frequent = result.frequent.map(([word, count]) => `${word} (${count})`).join(', ')
    return frequent ? `${table}\n\nKata penting yang paling sering: ${frequent}.` : table
  },
}

const librarian: Assistant = {
  id: 'catatan',
  name: 'Pencari catatan',
  description: 'Mengutip jawaban dari catatan Anda.',
  example: 'Kapan rapat bulanan diadakan?',
  help: 'Tidak ada catatan yang cocok dengan pertanyaan itu. Coba kata lain, atau tambahkan catatannya di menu Catatan.',
  answer: quoteNotes,
}

const TEXT_COMMAND = /^(?:tolong )?(?:buat )?(ringkas|rangkum|statistik|hitung kata)/i

function isCalculation(question: string): boolean {
  const expression = readExpression(question)
  if (!/\d/.test(expression)) return false
  // Yang isinya hanya angka dan tanda tetap dijawab kalkulator walau salah tulis, supaya kesalahannya dijelaskan.
  if (/^[\d\s.,;+\-*/^()%!×÷]+$/.test(expression)) return true
  try {
    calculate(expression)
    return true
  } catch (error) {
    if (error instanceof CalculationError) return false
    throw error
  }
}

/** Pilih asisten yang cocok dengan bentuk pertanyaannya. */
function choose(question: string, passages: Passage[]): [Assistant, string] | null {
  const command = TEXT_COMMAND.exec(question)?.[1]?.toLowerCase()
  const text = command && (command.startsWith('r') ? summarizer : counter)
  if (text) return [text, text.answer(question, passages) ?? text.help]

  const converted = converter.answer(question, passages)
  if (converted) return [converter, converted]

  if (isCalculation(question)) return [calculator, calculator.answer(question, passages)!]
  const quoted = quoteNotes(question, passages)
  return quoted ? [librarian, quoted] : null
}

const SPECIALISTS = [calculator, converter, summarizer, counter, librarian]

const general: Assistant = {
  id: 'serbaguna',
  name: 'Serbaguna',
  description: 'Memilih sendiri alat yang cocok dengan pertanyaan Anda.',
  example: 'Hitung (125 + 75) × 12',
  help: 'Saya bukan model bahasa, jadi hanya bisa mengerjakan hal tertentu:\n\n' +
    `${list(SPECIALISTS.map(({ description, example }) => `${description} Contoh: \`${example}\``))}\n\n` +
    'Untuk percakapan bebas, sambungkan Ollama.',
  answer(question, passages) {
    const chosen = choose(question, passages)
    return chosen && `${chosen[1]}\n\n*Dikerjakan oleh ${chosen[0].name}.*`
  },
}

export const ASSISTANTS = [general, ...SPECIALISTS]
