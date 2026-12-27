/** Isi basis data dengan contoh: tiga orang karangan, catatan, percakapan, dan pemakaian dua minggu terakhir. */
import { randomBytes } from 'node:crypto'
import { openDatabase } from './app.ts'
import { createUser, findByUsername, updateUser } from './base/accounts.ts'
import { createChat, updateChat } from './chat/chats.ts'
import { Replies } from './chat/replies.ts'
import { Notes } from './knowledge/notes.ts'
import { builtin } from './providers/builtin/index.ts'
import { Registry } from './providers/registry.ts'
import { loadSettings } from './settings.ts'

const PEOPLE = [
  { username: 'ani-demo', name: 'Ani Lestari', role: 'admin' },
  { username: 'budi-demo', name: 'Budi Santoso', role: 'user' },
  { username: 'citra-demo', name: 'Citra Wulandari', role: 'user' },
] as const

const NOTES = [
  ['Jadwal rapat perpustakaan', 'Rapat bulanan diadakan setiap Senin pertama pukul 16.00 di aula kecil. Bila Senin libur, rapat digeser ke hari Selasa.\n\nNotulen dibagikan paling lambat dua hari setelah rapat.'],
  ['Aturan peminjaman buku', 'Anggota boleh meminjam tiga buku selama 14 hari. Perpanjangan bisa dilakukan satu kali.\n\nDenda keterlambatan 500 rupiah per hari untuk tiap buku. Buku referensi hanya boleh dibaca di tempat.'],
  ['Anggaran bazar buku', 'Anggaran bazar tahun ini 4.500.000 rupiah. Sewa tenda 1.200.000 rupiah, konsumsi panitia 900.000 rupiah, dan cetak spanduk 350.000 rupiah. Sisanya untuk hadiah lomba.'],
  ['Kunci dan ruang', 'Kunci gudang disimpan Citra. Kunci aula kecil ada di pos satpam dan harus dicatat saat diambil.'],
] as const

const ARTICLE = `Perpustakaan desa membuka layanan pinjam buku keliling mulai bulan depan. Layanan keliling itu mendatangi enam dusun setiap hari Sabtu. Cuaca minggu lalu cukup cerah. Buku yang dipinjam lewat layanan keliling bisa dikembalikan di perpustakaan desa. Warga dusun mengusulkan judul buku untuk layanan keliling berikutnya. Harga cabai sedang naik. Petugas perpustakaan mencatat buku yang dipinjam di setiap dusun.`

const CHATS: { questions: string[]; model: string; pinned?: boolean }[] = [
  { questions: ['Kapan rapat bulanan diadakan?', 'Berapa denda terlambat mengembalikan buku?'], model: 'serbaguna', pinned: true },
  { questions: ['Hitung 4.500.000 - (1.200.000 + 900.000 + 350.000)', 'Berapa 15% dari 4.500.000?'], model: 'serbaguna' },
  { questions: [`Ringkas: ${ARTICLE}`], model: 'ringkas' },
  { questions: [`Statistik: ${ARTICLE}`], model: 'statistik' },
  { questions: ['Ubah 12 km ke mil', '30 celsius ke fahrenheit'], model: 'satuan' },
]

const DAYS = 14

const db = openDatabase(loadSettings().databasePath)
if (PEOPLE.some(({ username }) => findByUsername(db, username))) {
  console.error('Data contoh sudah ada.')
  process.exit(1)
}

const notes = new Notes(db)
const replies = new Replies(db, notes)
const registry = new Registry([builtin(0)])

console.log('Akun contoh. Kata sandinya hanya ditampilkan sekali:\n')
for (const [i, { username, name, role }] of PEOPLE.entries()) {
  const password = randomBytes(12).toString('base64url')
  const { id: userId } = await createUser(db, username, name, password)
  updateUser(db, userId, role, true)
  for (const [title, body] of NOTES) notes.create(userId, title, body)
  for (const { questions, model, pinned } of CHATS.slice(0, CHATS.length - i)) {
    let chat = createChat(db, userId)
    const target = (await registry.find(`bawaan/${model}`))!
    for (const question of questions) {
      const answer = replies.start({ userId, chat, question, useNotes: true, target, signal: new AbortController().signal })
      for await (const event of answer) if (event.type === 'start') chat = { ...chat, title: event.title }
    }
    if (pinned) updateChat(db, chat.id, 'Tanya catatan perpustakaan', true)
  }
  for (let ago = 1; ago < DAYS; ago++) {
    const questions = (ago * 7 + i * 5) % 13
    const day = new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
    if (questions) db.run('INSERT INTO usage VALUES (?, ?, ?, ?, ?)', day, userId, 'bawaan/serbaguna', questions, questions)
  }
  console.log(username.padEnd(12), password)
}
db.close()
