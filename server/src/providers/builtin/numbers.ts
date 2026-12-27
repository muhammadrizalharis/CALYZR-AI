/** Angka dalam penulisan Indonesia: titik untuk ribuan, koma untuk desimal. */

const formatter = new Intl.NumberFormat('id-ID', { maximumSignificantDigits: 12 })
const scientific = new Intl.NumberFormat('id-ID', { maximumSignificantDigits: 12, notation: 'scientific' })

export function formatNumber(value: number): string {
  const size = Math.abs(value)
  return (size !== 0 && (size >= 1e15 || size < 1e-6) ? scientific : formatter).format(value)
}

/**
 * "1.500,5" dibaca 1500,5 dan "1.500" dibaca seribu lima ratus. Titik yang tidak mungkin pemisah
 * ribuan dibaca sebagai desimal, jadi "2.5" tetap dua setengah.
 */
export function parseNumber(text: string): number | null {
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(text)) return Number(text.replaceAll('.', '').replace(',', '.'))
  if (/^\d+([.,]\d+)?$/.test(text)) return Number(text.replace(',', '.'))
  return null
}
