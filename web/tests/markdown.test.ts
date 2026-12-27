import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { parseMarkdown, safeHref } from '../src/markdown/parse.ts'
import { Markdown } from '../src/markdown/render.ts'

/** HTML tanpa atribut class, supaya pengujian tidak bergantung pada tampilannya. */
const html = (source: string) =>
  renderToStaticMarkup(createElement(Markdown, { source })).replace(/ (?:class|tabindex)="[^"]*"/g, '').replace(/^<div>|<\/div>$/g, '')

test('gaya huruf, kode, dan ganti baris', () => {
  assert.equal(html('Halo **tebal**, *miring*, ~~coret~~, dan `kode *asli*`.'),
    '<p>Halo <strong>tebal</strong>, <em>miring</em>, <del>coret</del>, dan <code>kode *asli*</code>.</p>')
  assert.equal(html('**tebal *dan miring***'), '<p><strong>tebal <em>dan miring</em></strong></p>')
  assert.equal(html('satu\ndua\n\ntiga'), '<p>satu<br/>dua</p><p>tiga</p>')
})

test('tanda yang bukan gaya huruf dibiarkan', () => {
  for (const text of ['2 * 3 * 4', 'nama_panjang_sekali', '**belum ditutup', '`belum ditutup', 'a*', '[bukan tautan]', '#bukan judul', '1.500']) {
    assert.equal(html(text), `<p>${text}</p>`)
  }
  assert.equal(html('\\*bukan miring\\* \\[x\\](y)'), '<p>*bukan miring* [x](y)</p>')
})

test('judul, garis, kutipan, dan blok kode', () => {
  assert.equal(html('# Satu\n### Tiga'), '<h3>Satu</h3><h5>Tiga</h5>')
  assert.equal(html('atas\n\n---\n\n> kutip **ini**\n> lagi'), '<p>atas</p><hr/><blockquote><p>kutip <strong>ini</strong><br/>lagi</p></blockquote>')
  assert.deepEqual(parseMarkdown('```js\nconst a = "<b>"\n\n# bukan judul\n```\nsesudah'), [
    { type: 'code', language: 'js', text: 'const a = "<b>"\n\n# bukan judul' },
    { type: 'paragraph', children: [{ type: 'text', text: 'sesudah' }] },
  ])
  assert.deepEqual(parseMarkdown('```\nbelum ditutup'), [{ type: 'code', language: '', text: 'belum ditutup' }])
})

test('daftar bertingkat dan bernomor', () => {
  assert.equal(html('- satu\n- dua\n  - anak\n  - lagi\n- tiga'),
    '<ul><li><div><p>satu</p></div></li><li><div><p>dua</p><ul><li><div><p>anak</p></div></li><li><div><p>lagi</p></div></li></ul></div></li><li><div><p>tiga</p></div></li></ul>')
  assert.equal(html('3. tiga\n\n4. empat\nsambungan'),
    '<ol start="3"><li><div><p>tiga</p></div></li><li><div><p>empat</p></div></li></ol><p>sambungan</p>')
  assert.equal(html('1. langkah\n   ```\n   kode\n   ```\n2. lanjut').match(/<li>/g)?.length, 2)
  assert.equal(html('- a\n1. b'), '<ul><li><div><p>a</p></div></li></ul><ol start="1"><li><div><p>b</p></div></li></ol>')
})

test('tabel', () => {
  assert.equal(html('| Nama | Nilai |\n|---|---:|\n| a \\| b | **1** |\n| kurang |'),
    '<div><table><thead><tr><th scope="col">Nama</th><th scope="col">Nilai</th></tr></thead><tbody><tr><td>a | b</td><td><strong>1</strong></td></tr><tr><td>kurang</td><td></td></tr></tbody></table></div>')
  assert.equal(html('a | b\nc | d'), '<p>a | b<br/>c | d</p>')
})

test('tautan hanya http dan https', () => {
  assert.equal(html('[situs](https://contoh.example/a?b=1&c=2)'),
    '<p><a href="https://contoh.example/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer nofollow">situs</a></p>')
  assert.match(html('lihat https://contoh.example/x.'), /href="https:\/\/contoh\.example\/x"[^>]*>https:\/\/contoh\.example\/x<\/a>\.<\/p>/)
  for (const href of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', 'file:///x', '//jahat.example', '/lokal', 'https:', 'http://[']) {
    assert.equal(safeHref(href), null, href)
    assert.doesNotMatch(html(`[klik](${href})`), /<a /, href)
  }
})

test('HTML dari pesan selalu menjadi teks', () => {
  const attacks = [
    '<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '**<svg onload=alert(1)>**', '`</code><script>x</script>`',
    '[<img src=x>](https://a.example/"onmouseover="alert(1))', '# <iframe srcdoc="x">', '| <b>a</b> |\n|---|\n| <i>b</i> |', '```"><script>\n</pre><script>x</script>\n```',
  ]
  for (const attack of attacks) {
    assert.doesNotMatch(html(attack), /<(?:script|img|svg|iframe|b|i)[\s>]|" ?on\w+=/i, attack)
  }
})

test('masukan yang dibuat untuk memperlambat tetap cepat', () => {
  const pieces = ['*', '**', '*a ', '**a ', '`', '` ', '[', '[a](', '~~', '> ', '- ', '  - ', '|', '|-', '#', '\\', 'http://', '1. a\n', '- a\n\n', '>', '\n', ' ', '---\n', '|a\n|-\n', '```\n']
  for (const piece of pieces) {
    for (const source of [piece.repeat(20_000 / piece.length), `${piece.repeat(100_000 / piece.length)}x`]) {
      const began = performance.now()
      parseMarkdown(source)
      const duration = performance.now() - began
      assert.ok(duration < 1000, `${JSON.stringify(piece)} butuh ${Math.round(duration)} ms`)
    }
  }
})
