/** Asisten bawaan: semuanya fungsi murni, jadi diuji tanpa server. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ASSISTANTS } from '../src/providers/builtin/assistants.ts'
import { calculate, CalculationError, normalize, readExpression } from '../src/providers/builtin/calculate.ts'
import { formatNumber, parseNumber } from '../src/providers/builtin/numbers.ts'
import { statistics } from '../src/providers/builtin/statistics.ts'
import { summarize } from '../src/providers/builtin/summarize.ts'
import { convert } from '../src/providers/builtin/units.ts'

const assistant = (id: string) => ASSISTANTS.find((candidate) => candidate.id === id)!

test('angka dibaca dengan penulisan Indonesia', () => {
  const cases: [string, number | null][] = [
    ['1.500', 1500], ['1.500,5', 1500.5], ['2.400.000', 2_400_000], ['2.5', 2.5], ['0,1', 0.1], ['12.34.56', null], ['1,2,3', null], ['5.', null],
  ]
  for (const [text, value] of cases) assert.equal(parseNumber(text), value, text)
  assert.equal(formatNumber(1234567.891), '1.234.567,891')
  assert.equal(formatNumber(0.1 + 0.2), '0,3')
  assert.equal(formatNumber(0), '0')
})

test('kalkulator: urutan hitung dan fungsi', () => {
  const cases: [string, number][] = [
    ['2 + 3 * 4', 14], ['(2 + 3) * 4', 20], ['10 - 4 - 3', 3], ['100 / 10 / 2', 5], ['2^3^2', 512], ['-2^2', -4], ['2^-1', 0.5],
    ['15% dari 2.400.000', 360_000], ['7 mod 4', 3], ['5!', 120], ['akar(144) + 2^5', 44], ['maks(3; 7,5; 2)', 7.5],
    ['rata(1; 2; 3)', 2], ['12 dibagi 4 kali 2', 6], ['3 x 4', 12], ['--5', 5], ['2 * -3', -6], ['bulat(pi * 100)', 314],
  ]
  for (const [expression, value] of cases) assert.equal(calculate(expression), value, expression)
})

test('kalkulator: yang bukan hitungan ditolak, termasuk kode', () => {
  const wrong = [
    '', '2 +', '(2', '2)', '2 3', '1 / 0', '5 mod 0', 'akar(-1)', '171!', '2,5!', '10^400', 'akar 9', 'akar(1; 2)', 'process.exit(1)',
    'constructor("x")()', '__proto__', 'toString()', 'globalThis', '1; 2', '`${1}`', '1.2.3', '('.repeat(41) + '1' + ')'.repeat(41),
    `${'2^'.repeat(60)}2`, `${'1+'.repeat(200)}1`,
  ]
  for (const expression of wrong) assert.throws(() => calculate(expression), CalculationError, expression)
})

test('kalkulator: kalimat tanya dan penulisan ulangnya', () => {
  assert.equal(readExpression('Berapa hasil dari 2 + 2?'), '2 + 2')
  assert.equal(readExpression('tolong hitung: 5 * 5 ='), '5 * 5')
  assert.equal(normalize('1500*2,5-(-3)^2'), '1.500 × 2,5 − (−3)^2')
  assert.equal(normalize('max(1;2)/4'), 'max(1; 2) ÷ 4')
})

test('pengubah satuan', () => {
  const cases: [string, string | undefined][] = [
    ['Ubah 5 mil ke km', '8,04672 km'], ['10 kaki ke m', '3,048 m'], ['berapa 2 ons dalam gram?', '200 g'], ['1,5 jam ke menit', '90 menit'],
    ['30 celsius ke fahrenheit', '86 °F'], ['-40 f ke c', '-40 °C'], ['0 °C ke K', '273,15 K'], ['2 hektare ke meter persegi', '20.000 m2'],
    ['72 km/jam menjadi m/s', '20 m/s'], ['1 gib ke mib', '1.024 mib'], ['5 kg ke km', undefined], ['5 zork ke km', undefined],
    ['pergi ke pasar', undefined], [`1${' '.repeat(5000)}x`, undefined],
  ]
  for (const [question, result] of cases) assert.equal(convert(question)?.to, result, question)
})

test('statistik teks', () => {
  const result = statistics('Rapat dimulai pukul 9. Rapat selesai siang!\n\nSemua hadir di rapat.')
  assert.deepEqual([result.words, result.sentences, result.paragraphs], [11, 3, 2])
  assert.deepEqual(result.frequent[0], ['rapat', 3])
  assert.equal(statistics('👋🏽').words, 0)
})

const ARTICLE = `Perpustakaan desa membuka layanan pinjam buku keliling mulai bulan depan.
Layanan keliling itu mendatangi enam dusun setiap hari Sabtu. Cuaca minggu lalu cukup cerah.
Buku yang dipinjam lewat layanan keliling bisa dikembalikan di perpustakaan desa.
Kucing penjaga perpustakaan bernama Belang. Warga dusun mengusulkan judul buku untuk layanan keliling berikutnya.
Harga cabai sedang naik. Petugas perpustakaan mencatat buku yang dipinjam di setiap dusun.`

test('peringkas memilih kalimat asli yang paling mewakili', () => {
  const { chosen, total } = summarize(ARTICLE)
  assert.deepEqual([total, chosen.length], [8, 2])
  assert.ok(chosen.every((sentence) => ARTICLE.includes(sentence)))
  assert.ok(chosen.every((sentence) => /keliling/.test(sentence)), chosen.join(' | '))
  assert.ok(ARTICLE.indexOf(chosen[0]!) < ARTICLE.indexOf(chosen[1]!))
})

test('pencari catatan mengutip kalimatnya beserta nomor sumber', () => {
  const passages = [
    { noteId: 7, title: 'Jadwal', text: 'Rapat bulanan diadakan Senin pertama. Konsumsi disiapkan Budi.' },
    { noteId: 9, title: 'Lain', text: 'Kunci gudang ada di Citra.' },
  ]
  const answer = assistant('catatan').answer('Kapan rapat bulanan?', passages)!
  assert.match(answer, /- Rapat bulanan diadakan Senin pertama\. \[1\]/)
  assert.doesNotMatch(answer, /gudang|Konsumsi/)
  assert.equal(assistant('catatan').answer('Siapa presiden?', passages), null)
})

test('serbaguna memilih alat yang cocok dan menyebut namanya', () => {
  const cases: [string, RegExp][] = [
    ['Hitung (125 + 75) × 12', /2\.400\*\*\n\n\*Dikerjakan oleh Kalkulator/], ['Ubah 5 mil ke km', /Pengubah satuan/],
    ['1 / 0', /membagi dengan nol[^]*Kalkulator/], [`Ringkas: ${ARTICLE}`, /2 dari 8 kalimat[^]*Peringkas/],
    [`Statistik: ${ARTICLE}`, /\| Kalimat \| 8 \|[^]*Statistik teks/], ['Ringkas: pendek saja', /empat kalimat/],
  ]
  for (const [question, answer] of cases) assert.match(assistant('serbaguna').answer(question, [])!, answer, question)
  for (const question of ['Halo, apa kabar?', 'Kapan rapat 2026?', '👋']) assert.equal(assistant('serbaguna').answer(question, []), null, question)
})

test('masukan yang dibuat untuk memperlambat tetap cepat', () => {
  const inputs = [' ', '1', '(', '.', 'a ', '1 ', 'ringkas ', '. ', '\n', '1.', '%', '- ', 'dr. ']
    .flatMap((piece) => [piece.repeat(12_000 / piece.length), `${piece.repeat(11_990 / piece.length)}x`])
  for (const { id, answer } of ASSISTANTS) {
    for (const input of inputs) {
      for (const question of [input, `ringkas: ${input}`.slice(0, 12_000)]) {
        const began = performance.now()
        answer(question, [{ noteId: 1, title: 'x', text: input }])
        assert.ok(performance.now() - began < 1000, `${id} lambat untuk ${JSON.stringify(input.slice(0, 5))}`)
      }
    }
  }
})
