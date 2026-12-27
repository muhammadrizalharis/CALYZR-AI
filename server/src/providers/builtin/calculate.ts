/** Kalkulator dengan pengurai buatan sendiri. Tidak ada eval, jadi yang bisa dijalankan hanya hitungan. */
import { formatNumber, parseNumber } from './numbers.ts'

export class CalculationError extends Error {}

const MAX_LENGTH = 300
const MAX_DEPTH = 40

const CONSTANTS: Record<string, number> = { pi: Math.PI, 'π': Math.PI, e: Math.E }

const FUNCTIONS: Record<string, (...values: number[]) => number> = {
  akar: Math.sqrt,
  sqrt: Math.sqrt,
  abs: Math.abs,
  bulat: Math.round,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  ln: Math.log,
  log: Math.log10,
  min: Math.min,
  maks: Math.max,
  max: Math.max,
  rata: (...values) => values.reduce((a, b) => a + b, 0) / values.length,
}

const SEVERAL_VALUES = new Set(['min', 'maks', 'max', 'rata'])

/** Kata dan lambang lain yang artinya sama dengan sebuah operator. */
const OPERATORS: Record<string, string> = {
  '×': '*', x: '*', kali: '*', dikali: '*', dari: '*', '÷': '/', ':': '/', dibagi: '/', bagi: '/', '−': '-', '–': '-',
  tambah: '+', ditambah: '+', kurang: '-', dikurangi: '-', pangkat: '^', '**': '^', persen: '%', modulo: 'mod',
}

type Token = { kind: 'number'; value: number } | { kind: 'word' | 'sign'; value: string }

function tokenize(text: string): Token[] {
  const tokens: Token[] = []
  for (const [part] of text.toLowerCase().matchAll(/\d[\d.,]*|[\p{L}]+|\*\*|\S/gu)) {
    if (/^\d/.test(part)) {
      const value = parseNumber(part)
      if (value === null) throw new CalculationError(`Angka "${part}" tidak bisa dibaca.`)
      tokens.push({ kind: 'number', value })
    } else {
      const value = Object.hasOwn(OPERATORS, part) ? OPERATORS[part]! : part
      tokens.push({ kind: /^\p{L}/u.test(value) && value !== 'mod' ? 'word' : 'sign', value })
    }
  }
  return tokens
}

/**
 * Turun dari tanda yang paling lemah ke yang paling kuat:
 *   jumlah := kali (('+' | '-') kali)*
 *   kali   := tanda (('*' | '/' | 'mod') tanda)*
 *   tanda  := ('-' | '+') tanda | pangkat
 *   pangkat := satuan ('^' tanda)?
 *   satuan := angka | tetapan | fungsi '(' jumlah (';' jumlah)* ')' | '(' jumlah ')', lalu '%' atau '!'
 */
class Parser {
  readonly #tokens: Token[]
  #position = 0
  #depth = 0

  constructor(tokens: Token[]) {
    this.#tokens = tokens
  }

  parse(): number {
    const value = this.#sum()
    const extra = this.#tokens[this.#position]
    if (extra) throw new CalculationError(`"${extra.value}" tidak diharapkan di situ.`)
    return value
  }

  #take(...signs: string[]): string | null {
    const token = this.#tokens[this.#position]
    if (token?.kind !== 'sign' || !signs.includes(token.value)) return null
    this.#position++
    return token.value
  }

  #sum(): number {
    if (++this.#depth > MAX_DEPTH) throw new CalculationError('Tanda kurungnya terlalu dalam.')
    let value = this.#product()
    for (let sign; (sign = this.#take('+', '-'));) value = sign === '+' ? value + this.#product() : value - this.#product()
    this.#depth--
    return value
  }

  #product(): number {
    let value = this.#signed()
    for (let sign; (sign = this.#take('*', '/', 'mod'));) {
      const right = this.#signed()
      if (sign !== '*' && right === 0) throw new CalculationError('Tidak bisa membagi dengan nol.')
      value = sign === '*' ? value * right : sign === '/' ? value / right : value % right
    }
    return value
  }

  #signed(): number {
    let negative = false
    for (let sign; (sign = this.#take('-', '+'));) if (sign === '-') negative = !negative
    const value = this.#power()
    return negative ? -value : value
  }

  #power(): number {
    const base = this.#unit()
    if (!this.#take('^')) return base
    if (++this.#depth > MAX_DEPTH) throw new CalculationError('Pangkatnya terlalu dalam.')
    const value = base ** this.#signed()
    this.#depth--
    return value
  }

  #unit(): number {
    let value = this.#primary()
    for (let sign; (sign = this.#take('%', '!'));) value = sign === '%' ? value / 100 : factorial(value)
    return value
  }

  #primary(): number {
    const token = this.#tokens[this.#position++]
    if (!token) throw new CalculationError('Hitungannya belum selesai.')
    if (token.kind === 'number') return token.value
    if (token.value === '(') {
      const value = this.#sum()
      if (!this.#take(')')) throw new CalculationError('Kurung tutupnya kurang.')
      return value
    }
    if (token.kind === 'word' && Object.hasOwn(CONSTANTS, token.value)) return CONSTANTS[token.value]!
    if (token.kind === 'word' && Object.hasOwn(FUNCTIONS, token.value)) return this.#call(token.value)
    throw new CalculationError(`"${token.value}" tidak dikenal.`)
  }

  #call(name: string): number {
    if (!this.#take('(')) throw new CalculationError(`Tulis nilainya di dalam kurung, misalnya ${name}(9).`)
    const values = [this.#sum()]
    while (this.#take(';')) values.push(this.#sum())
    if (!this.#take(')')) throw new CalculationError('Kurung tutupnya kurang. Pisahkan beberapa nilai dengan titik koma.')
    if (values.length > 1 && !SEVERAL_VALUES.has(name)) throw new CalculationError(`${name} hanya menerima satu nilai.`)
    return FUNCTIONS[name]!(...values)
  }
}

function factorial(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 170) throw new CalculationError('Faktorial hanya untuk bilangan bulat 0–170.')
  let result = 1
  for (let i = 2; i <= value; i++) result *= i
  return result
}

export function calculate(expression: string): number {
  if (expression.length > MAX_LENGTH) throw new CalculationError(`Hitungan paling panjang ${MAX_LENGTH} huruf.`)
  const value = new Parser(tokenize(expression)).parse()
  if (!Number.isFinite(value)) throw new CalculationError('Hasilnya tidak terhingga atau tidak ada.')
  return value
}

/** Buang kata tanya di awal dan tanda di akhir: "Berapa 2 + 2?" menjadi "2 + 2". */
export function readExpression(question: string): string {
  if (question.length > MAX_LENGTH) return question
  return question.trim()
    .replace(/^(?:tolong |coba )?(?:hitung(?:lah|kan)?|berapa(?:kah)?(?: hasil(?: dari)?)?)\b:?\s*/i, '')
    .replace(/[=?.\s]+$/, '')
}

const SHOWN: Record<string, string> = { '*': '×', '/': '÷', '-': '−' }

/** Tulis ulang seperti yang dibaca mesin, supaya salah baca angka langsung terlihat. */
export function normalize(expression: string): string {
  let text = ''
  // Tanda setelah angka atau kurung tutup adalah operator; selain itu tanda bilangan, seperti pada "−2".
  let afterValue = false
  for (const { kind, value } of tokenize(expression)) {
    if (typeof value === 'number') text += formatNumber(value)
    else if (kind === 'word' || value === '^') text += value
    else if (value === ';') text += '; '
    else if (afterValue && ['+', '-', '*', '/', 'mod'].includes(value)) text += ` ${SHOWN[value] ?? value} `
    else text += SHOWN[value] ?? value
    afterValue = kind !== 'sign' || [')', '%', '!'].includes(value)
  }
  return text
}
