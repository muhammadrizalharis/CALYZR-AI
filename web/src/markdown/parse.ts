/**
 * Pengurai Markdown kecil. Hasilnya pohon data, bukan HTML, jadi tidak ada isi pesan yang bisa menjadi skrip.
 * Yang dikenal: judul, paragraf, daftar, kutipan, tabel, blok kode, garis, tebal, miring, coret, kode, dan tautan.
 */
export type Inline =
  | { type: 'text' | 'code'; text: string }
  | { type: 'strong' | 'em' | 'del'; children: Inline[] }
  | { type: 'link'; href: string; children: Inline[] }
  | { type: 'break' }

export type Block =
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'heading'; level: number; children: Inline[] }
  | { type: 'code'; language: string; text: string }
  | { type: 'list'; ordered: boolean; start: number; items: Block[][] }
  | { type: 'quote'; blocks: Block[] }
  | { type: 'table'; align: ('left' | 'center' | 'right')[]; header: Inline[][]; rows: Inline[][][] }
  | { type: 'rule' }

/** Lebih panjang dari ini, sebuah paragraf ditampilkan apa adanya supaya penguraiannya tidak lambat. */
const MAX_INLINE = 20_000
const MAX_DEPTH = 6

/** Hanya tautan http dan https yang dibuat. Selain itu, misalnya javascript:, tetap menjadi teks. */
export function safeHref(text: string): string | null {
  if (!/^https?:\/\//i.test(text) || !URL.canParse(text)) return null
  return new URL(text).href
}

const ESCAPE = /\\([!-/:-@[-`{-~])/y
const LINK = /\[([^[\]\n]{1,500})\]\(([^\s()<>]{1,2000})\)/y
const BARE_LINK = /https?:\/\/[^\s<>"'`*]{1,2000}/iy
const PLAIN = /[^\\[`*~h\n]+/y
const MARKS = [['**', 'strong'], ['~~', 'del'], ['*', 'em']] as const

function matchAt(pattern: RegExp, text: string, at: number): RegExpExecArray | null {
  pattern.lastIndex = at
  return pattern.exec(text)
}

/** Letak penutup sebuah tanda, atau -1. Penutup tidak boleh didahului spasi. */
function findClose(text: string, mark: string, from: number): number {
  for (let at = text.indexOf(mark, from + 1); at >= 0; at = text.indexOf(mark, at + mark.length)) {
    const single = mark === '*' && (text[at + 1] === '*' || text[at - 1] === '*')
    // "***" menutup dua gaya sekaligus: yang tebal memakai dua bintang terakhir.
    if (!single && !/\s/.test(text[at - 1]!)) return mark === '**' && text[at + 2] === '*' ? at + 1 : at
  }
  return -1
}

export function parseInline(text: string, depth = 0): Inline[] {
  if (text.length > MAX_INLINE || depth > MAX_DEPTH) return [{ type: 'text', text }]
  const nodes: Inline[] = []
  const missing = new Set<string>()
  let plain = ''
  let at = 0
  const push = (node: Inline, end: number) => {
    if (plain) nodes.push({ type: 'text', text: plain })
    plain = ''
    nodes.push(node)
    at = end
  }

  scan: while (at < text.length) {
    if (text[at] === '\n') {
      push({ type: 'break' }, at + 1)
      continue
    }
    const escaped = matchAt(ESCAPE, text, at)
    if (escaped) {
      plain += escaped[1]
      at += 2
      continue
    }
    if (text[at] === '`') {
      const ticks = matchAt(/`+/y, text, at)![0]
      const close = text.indexOf(ticks, at + ticks.length)
      if (close > 0) push({ type: 'code', text: text.slice(at + ticks.length, close).trim() }, close + ticks.length)
      else {
        plain += ticks
        at += ticks.length
      }
      continue
    }
    const link = matchAt(LINK, text, at)
    const href = link && safeHref(link[2]!)
    if (href) {
      push({ type: 'link', href, children: parseInline(link[1]!, MAX_DEPTH) }, at + link[0].length)
      continue
    }
    const bare = /\w/.test(text[at - 1] ?? '') ? null : matchAt(BARE_LINK, text, at)?.[0].replace(/[.,;:!?)\]]+$/, '')
    const bareHref = bare && safeHref(bare)
    if (bareHref) {
      push({ type: 'link', href: bareHref, children: [{ type: 'text', text: bare }] }, at + bare.length)
      continue
    }
    for (const [mark, type] of MARKS) {
      if (missing.has(mark) || !text.startsWith(mark, at) || /\s/.test(text[at + mark.length] ?? ' ')) continue
      const close = findClose(text, mark, at + mark.length)
      if (close > 0) {
        push({ type, children: parseInline(text.slice(at + mark.length, close), depth + 1) }, close + mark.length)
        continue scan
      }
      // Bila dari sini tidak ada penutupnya, tanda berikutnya juga tidak akan menemukannya.
      missing.add(mark)
    }
    const rest = matchAt(PLAIN, text, at)?.[0] ?? text[at]!
    plain += rest
    at += rest.length
  }
  if (plain) nodes.push({ type: 'text', text: plain })
  return nodes
}

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([\w+#.-]{0,30})/
const HEADING = /^ {0,3}(#{1,6}) +(.*)$/
const RULE = /^ {0,3}([-*_])(?: *\1){2,} *$/
const ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])( +)(?=\S)/

/** Sel tabel. `\|` adalah garis tegak biasa, bukan batas sel. */
function cells(line: string): string[] {
  const parts = line.trim().replace(/^\|/, '').split(/(?<!\\)\|/).map((cell) => cell.trim().replaceAll('\\|', '|'))
  return parts.at(-1) === '' ? parts.slice(0, -1) : parts
}

function isTable(header: string, divider: string | undefined): boolean {
  if (!header.includes('|') || !divider?.includes('-')) return false
  const marks = cells(divider)
  return marks.length === cells(header).length && marks.every((cell) => /^:?-+:?$/.test(cell))
}

const startsBlock = (line: string, next: string | undefined) =>
  FENCE.test(line) || HEADING.test(line) || RULE.test(line) || ITEM.test(line) || /^ {0,3}>/.test(line) || isTable(line, next)

export function parseMarkdown(source: string, depth = 0): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').replaceAll('\t', '    ').split('\n')
  if (depth > MAX_DEPTH) return [{ type: 'paragraph', children: [{ type: 'text', text: source }] }]
  const blocks: Block[] = []
  let at = 0
  /** Ambil baris selama syaratnya terpenuhi. */
  const takeWhile = (fits: (line: string, index: number) => boolean): string[] => {
    const start = at
    while (at < lines.length && fits(lines[at]!, at)) at++
    return lines.slice(start, at)
  }

  while (at < lines.length) {
    const line = lines[at]!
    if (!line.trim()) {
      at++
      continue
    }
    const fence = FENCE.exec(line)
    if (fence) {
      at++
      const text = takeWhile((next) => !next.trim().startsWith(fence[1]!)).join('\n')
      at++
      blocks.push({ type: 'code', language: fence[2]!, text })
      continue
    }
    const heading = HEADING.exec(line)
    if (heading) {
      at++
      blocks.push({ type: 'heading', level: heading[1]!.length, children: parseInline(heading[2]!.trim()) })
      continue
    }
    if (RULE.test(line)) {
      at++
      blocks.push({ type: 'rule' })
      continue
    }
    if (/^ {0,3}>/.test(line)) {
      const quoted = takeWhile((next) => /^ {0,3}>/.test(next)).map((next) => next.replace(/^ {0,3}> ?/, ''))
      blocks.push({ type: 'quote', blocks: parseMarkdown(quoted.join('\n'), depth + 1) })
      continue
    }
    const item = ITEM.exec(line)
    if (item) {
      const ordered = /\d/.test(item[2]!)
      const items: Block[][] = []
      for (let next = item; next && /\d/.test(next[2]!) === ordered; next = ITEM.exec(lines[at] ?? '')!) {
        const indent = next[0].length
        const first = lines[at++]!.slice(indent)
        const rest = takeWhile((later, i) => {
          if (later.trim()) return later.length - later.trimStart().length >= Math.min(indent, 2) && !(ITEM.test(later) && later.search(/\S/) < 2)
          return /^ {2,}\S/.test(lines[i + 1] ?? '')
        })
        const smallest = Math.min(indent, ...rest.filter((later) => later.trim()).map((later) => later.search(/\S/)))
        items.push(parseMarkdown([first, ...rest.map((later) => later.slice(smallest))].join('\n'), depth + 1))
        // Baris kosong di antara dua butir tidak memutus daftarnya.
        if (!lines[at]?.trim() && ITEM.test(lines[at + 1] ?? '')) at++
      }
      blocks.push({ type: 'list', ordered, start: ordered ? Number.parseInt(item[2]!, 10) : 1, items })
      continue
    }
    if (isTable(line, lines[at + 1])) {
      const header = cells(line)
      const align = cells(lines[at + 1]!).map((cell) => (cell.endsWith(':') ? (cell.startsWith(':') ? 'center' : 'right') : 'left'))
      at += 2
      const rows = takeWhile((next) => next.includes('|')).map((row) => {
        const values = cells(row)
        return header.map((_, i) => parseInline(values[i] ?? ''))
      })
      blocks.push({ type: 'table', align, header: header.map((cell) => parseInline(cell)), rows })
      continue
    }
    const first = at
    const paragraph = takeWhile((next, i) => next.trim() !== '' && (i === first || !startsBlock(next, lines[i + 1])))
    blocks.push({ type: 'paragraph', children: parseInline(paragraph.map((next) => next.trim()).join('\n')) })
  }
  return blocks
}
