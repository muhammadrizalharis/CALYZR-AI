/** Memecah teks menjadi kalimat dan kata untuk pencarian, ringkasan, dan statistik. */

/** Kata yang terlalu umum untuk membedakan satu catatan dari yang lain. */
const COMMON = new Set(
  `ada adalah agar aku akan anda antara apa apakah atas atau bagaimana bagi bahwa banyak beberapa berapa bila bisa
  boleh bukan dalam dan dapat dari dengan di dia harus hanya hingga ia ingin ini itu jadi jika juga kalau kami kamu
  kapan karena ke kepada ketika kita lagi lain lalu lebih maka mana masih mereka mengapa namun nya oleh pada paling
  para per perlu pernah pula saat saja sampai sangat saya sebagai sebuah secara sedang segera sehingga sejak semua
  seperti serta setelah setiap siapa suatu sudah supaya tapi telah tentang tetapi tersebut tidak tiap untuk yaitu
  yakni yang a an and are as at be by for from how in is it of on or that the this to was what when where which who with`
    .split(/\s+/),
)

/** Singkatan yang titiknya bukan akhir kalimat. */
const ABBREVIATIONS = new Set(['dr', 'prof', 'ir', 'hj', 'h', 'no', 'jl', 'dll', 'dsb', 'hal', 'tgl', 'st', 'sdr', 'bpk', 'vs', 'mr', 'mrs'])

export const words = (text: string): string[] => text.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu) ?? []

/** Kata tanpa kata umum, dalam bentuk aslinya. */
export const keywords = (text: string): string[] => words(text).filter((word) => !COMMON.has(word))

/** Ganti `affix`, kecuali yang tersisa terlalu pendek untuk dikenali. */
function strip(word: string, affix: RegExp, replacement = ''): string {
  const rest = word.replace(affix, replacement)
  return rest.length >= 4 ? rest : word
}

/** Awalan me- dan pe- meluluhkan huruf pertama: "memakai" dari "pakai", "menulis" dari "tulis". */
const MELTED: [RegExp, string][] = [[/^[mp]em(?=[aiueo])/, 'p'], [/^[mp]eny/, 's'], [/^[mp]en(?=[aiueo])/, 't']]
const PREFIX = /^(?:memper|diper|keter|keber|per|ber|ter|[mp]eng|[mp]em|[mp]en|[mp]e|di|ke|se)/
const SUFFIX = /(?:kan|an|i)$/

/**
 * Buang imbuhan yang umum, supaya "meminjam", "dipinjam", dan "peminjaman" bertemu di "pinjam". Aturannya kasar
 * dan kadang salah, tetapi catatan dan pertanyaan dipotong dengan cara yang sama.
 */
export function stem(word: string): string {
  if (word.length < 5 || /\d/.test(word)) return word
  const bare = strip(strip(word, /(?:lah|kah|pun)$/), /(?:nya|ku|mu)$/)
  const melted = MELTED.find(([prefix]) => prefix.test(bare))
  const base = melted ? strip(bare, ...melted) : strip(bare, PREFIX)
  // Dua kali, supaya "simpan" dan "simpanan" tetap berujung sama.
  return strip(strip(base, SUFFIX), SUFFIX)
}

/** Kata penting dalam bentuk dasarnya. */
export const terms = (text: string): string[] => keywords(text).map(stem)

export function sentences(text: string): string[] {
  const found: string[] = []
  for (const line of text.split('\n')) {
    let start = 0
    for (const { index, 0: mark } of line.matchAll(/[.!?](?=\s)/g)) {
      const lastWord = /[\p{L}\p{N}]*$/u.exec(line.slice(Math.max(start, index - 20), index))![0].toLowerCase()
      const listNumber = /^\d{1,2}$/.test(lastWord) && line.slice(start, index).trim() === lastWord
      if (mark === '.' && (listNumber || ABBREVIATIONS.has(lastWord))) continue
      found.push(line.slice(start, index + 1).trim())
      start = index + 1
    }
    found.push(line.slice(start).trim())
  }
  return found.filter((sentence) => /[\p{L}\p{N}]/u.test(sentence))
}
