/** Pengubah satuan. Nilai di tabel adalah banyaknya satuan dasar dalam satu satuan itu. */
import { formatNumber, parseNumber } from './numbers.ts'

const TABLE: Record<string, [names: string, size: number][]> = {
  panjang: [
    ['mm milimeter', 0.001], ['cm sentimeter senti', 0.01], ['m meter', 1], ['km kilometer kilo', 1000],
    ['inci inch in', 0.0254], ['kaki feet foot ft', 0.3048], ['yard yd', 0.9144], ['mil mile miles', 1609.344],
    ['mil-laut nmi', 1852],
  ],
  berat: [
    ['mg miligram', 1e-6], ['g gram gr', 0.001], ['ons', 0.1], ['kg kilogram', 1], ['kuintal kwintal', 100],
    ['ton', 1000], ['pon pound lb lbs', 0.45359237], ['ounce oz', 0.028349523125],
  ],
  isi: [
    ['ml mililiter cc', 0.001], ['l liter litre', 1], ['m3 m³ kubik', 1000], ['galon-as gallon', 3.785411784],
    ['sdt', 0.005], ['sdm', 0.015],
  ],
  luas: [
    ['cm2 cm²', 0.0001], ['m2 m² meter-persegi', 1], ['are', 100], ['ha hektare hektar', 10_000], ['km2 km²', 1e6],
    ['acre', 4046.8564224],
  ],
  waktu: [
    ['ms milidetik', 0.001], ['detik dtk s', 1], ['menit mnt', 60], ['jam', 3600], ['hari', 86_400],
    ['minggu pekan', 604_800],
  ],
  kecepatan: [['m/s', 1], ['km/jam km/h kpj', 1 / 3.6], ['mph', 0.44704], ['knot', 1852 / 3600]],
  data: [
    ['bit', 0.125], ['byte b', 1], ['kb', 1e3], ['mb', 1e6], ['gb', 1e9], ['tb', 1e12],
    ['kib', 1024], ['mib', 1024 ** 2], ['gib', 1024 ** 3], ['tib', 1024 ** 4],
  ],
}

/** Suhu tidak bisa dikalikan saja karena titik nolnya berbeda. */
const TEMPERATURES: Record<string, { toCelsius: (t: number) => number; fromCelsius: (t: number) => number }> = {
  C: { toCelsius: (t) => t, fromCelsius: (t) => t },
  F: { toCelsius: (t) => ((t - 32) * 5) / 9, fromCelsius: (t) => (t * 9) / 5 + 32 },
  K: { toCelsius: (t) => t - 273.15, fromCelsius: (t) => t + 273.15 },
  R: { toCelsius: (t) => t * 1.25, fromCelsius: (t) => t * 0.8 },
}
const TEMPERATURE_NAMES: Record<string, string> = {
  c: 'C', celsius: 'C', celcius: 'C', f: 'F', fahrenheit: 'F', k: 'K', kelvin: 'K', r: 'R', reamur: 'R',
}

interface Unit {
  kind: string
  name: string
  size: number
}

const UNITS = new Map<string, Unit>(
  Object.entries(TABLE).flatMap(([kind, units]) =>
    units.flatMap(([names, size]) => names.split(' ').map((name, _i, all): [string, Unit] => [name, { kind, name: all[0]!, size }])),
  ),
)

export interface Conversion {
  from: string
  to: string
  kind: string
}

const findUnit = (name: string) => UNITS.get(name.trim().replace(/ (?=persegi|laut)/, '-'))
const findTemperature = (name: string) => TEMPERATURE_NAMES[name.trim().replace(/^(?:derajat |°\s?)/, '')]

/** Baca kalimat seperti "ubah 10 km ke mil". Hasilnya null bila bukan permintaan ubah satuan. */
export function convert(question: string): Conversion | null {
  if (question.length > 80) return null
  const text = question.toLowerCase().trim().replace(/[?.\s]+$/, '')
    .replace(/^(?:tolong |coba )?(?:ubah|konversi(?:kan)?|berapa|suhu) /, '')
  const match = /^(-?[\d.,]+) ?(\D.*?) (?:ke|dalam|menjadi|jadi|sama dengan berapa) (.+)$/.exec(text)
  if (!match) return null
  const [, amountText = '', fromName = '', toName = ''] = match
  const size = parseNumber(amountText.replace('-', ''))
  if (size === null) return null
  const amount = amountText.startsWith('-') ? -size : size

  const [warmFrom, warmTo] = [findTemperature(fromName), findTemperature(toName)]
  if (warmFrom && warmTo) {
    const result = TEMPERATURES[warmTo]!.fromCelsius(TEMPERATURES[warmFrom]!.toCelsius(amount))
    const show = (value: number, unit: string) => `${formatNumber(value)} ${unit === 'K' ? 'K' : `°${unit}`}`
    return { from: show(amount, warmFrom), to: show(result, warmTo), kind: 'suhu' }
  }
  const [from, to] = [findUnit(fromName), findUnit(toName)]
  if (!from || !to || from.kind !== to.kind) return null
  return {
    from: `${formatNumber(amount)} ${from.name}`,
    to: `${formatNumber((amount * from.size) / to.size)} ${to.name}`,
    kind: from.kind,
  }
}

export const UNIT_NAMES = Object.entries(TABLE).map(([kind, units]) => `${kind} (${units.map(([names]) => names.split(' ')[0]).join(', ')})`)
