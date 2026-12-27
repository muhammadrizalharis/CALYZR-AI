/** Mengubah hasil pengurai menjadi elemen React. Ditulis tanpa JSX supaya bisa diuji langsung oleh Node. */
import { createElement as h, useMemo, useState, type ReactNode } from 'react'
import { parseMarkdown, type Block, type Inline } from './parse.ts'

const ALIGN = { left: undefined, center: 'tengah', right: 'kanan' }

function inline(nodes: Inline[]): ReactNode[] {
  return nodes.map((node, key) => {
    switch (node.type) {
      case 'text': return node.text
      case 'break': return h('br', { key })
      case 'code': return h('code', { key }, node.text)
      case 'link': return h('a', { key, href: node.href, target: '_blank', rel: 'noopener noreferrer nofollow' }, inline(node.children))
      default: return h(node.type, { key }, inline(node.children))
    }
  })
}

function CodeBlock({ language, text }: { language: string; text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => void navigator.clipboard.writeText(text).then(() => setCopied(true))
  return h('figure', null,
    h('figcaption', null, language || 'teks', h('button', { type: 'button', onClick: copy }, copied ? 'Tersalin' : 'Salin')),
    h('pre', { tabIndex: 0 }, h('code', null, text)))
}

function table({ align, header, rows }: Extract<Block, { type: 'table' }>, key: number): ReactNode {
  const row = (tag: 'th' | 'td', cells: Inline[][]) => cells.map((cell, i) =>
    h(tag, { key: i, scope: tag === 'th' ? 'col' : undefined, className: ALIGN[align[i]!] }, inline(cell)))
  return h('div', { key, className: 'tabel', tabIndex: 0 },
    h('table', null,
      h('thead', null, h('tr', null, row('th', header))),
      h('tbody', null, rows.map((cells, i) => h('tr', { key: i }, row('td', cells))))))
}

function block(node: Block, key: number): ReactNode {
  switch (node.type) {
    // Judul di dalam jawaban dimulai dari h3, karena h1 dan h2 dipakai halamannya.
    case 'heading': return h(`h${Math.min(node.level + 2, 6)}`, { key }, inline(node.children))
    case 'paragraph': return h('p', { key }, inline(node.children))
    case 'code': return h(CodeBlock, { key, language: node.language, text: node.text })
    case 'quote': return h('blockquote', { key }, node.blocks.map(block))
    case 'rule': return h('hr', { key })
    case 'table': return table(node, key)
    case 'list': return h(node.ordered ? 'ol' : 'ul', { key, start: node.ordered ? node.start : undefined },
      node.items.map((item, i) => h('li', { key: i }, h('div', null, item.map(block)))))
  }
}

export function Markdown({ source }: { source: string }) {
  const blocks = useMemo(() => parseMarkdown(source), [source])
  return h('div', { className: 'markdown' }, blocks.map(block))
}
