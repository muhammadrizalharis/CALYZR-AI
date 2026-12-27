# Arsitektur

## Perjalanan sebuah pertanyaan

1. Tampilan mengirim `POST /api/chats/:id/messages`. `base/guard.ts` memeriksa host, header, dan ukurannya.
   `base/http.ts` memeriksa sesi dan isiannya.
2. `chat/routes.ts` memastikan percakapan itu milik pengirim dan modelnya ada di daftar.
3. `chat/replies.ts` mencari potongan catatan yang cocok. Lalu, dalam satu transaksi, kredit dipotong dan pertanyaan
   disimpan bersama tempat kosong untuk jawabannya.
4. Penyedia model menghasilkan teks sedikit demi sedikit. Tiap potongan langsung dikirim sebagai kejadian SSE.
5. Jawaban disimpan dengan status `done`, `stopped`, atau `failed`, beserta catatan yang dikutip.

## Bagaimana Stop bekerja

Tiap jawaban yang berjalan punya satu `AbortController`. Tombol Stop, menutup tab, membuang percakapan, dan
menonaktifkan akun semuanya membunyikan sinyal yang sama. Sinyal itu diteruskan ke penyedia, jadi sambungan ke Ollama
ikut terputus. Teks yang sudah jadi tetap disimpan. Pengujiannya memeriksa sisi server, bukan hanya tampilannya.

## Dua lapis kode

| Lapis | Isi | Aturannya |
|---|---|---|
| `server/src/base/`, `web/src/base/`, `shared/base.ts` | Akun, sesi, pembatas, pemeriksaan permintaan, basis data, audit, perintah terminal, dan komponen antarmuka | Tidak tahu apa-apa tentang chat |
| Folder lain | Chat, catatan, penyedia, dan laporan | Boleh memakai lapis dasar |

Lapis dasar bisa dipakai aplikasi lain dengan menyalin foldernya. Yang perlu diganti adalah nama produk di
`server/src/settings.ts` dan `web/src/base/api.ts`, daftar jalur di `app.ts`, serta skema tabelnya.

## Keputusan rancangan

| Keputusan | Alasan |
|---|---|
| Server tanpa dependensi | Node sudah punya HTTP, SQLite, scrypt, dan bisa menjalankan TypeScript langsung. Image akhirnya tidak memuat `node_modules`. |
| Jalur ditulis sebagai data | Satu definisi `route({ method, path, access, body })` dipakai untuk memeriksa hak, memeriksa isian, tipe TypeScript, dan [`API.md`](API.md). Jalur tanpa `access` tidak lolos pemeriksaan tipe. |
| SQLite lewat satu sambungan yang sinkron | Dua permintaan serentak tidak bisa memakai sisa kredit yang sama. Akibatnya, kueri yang lambat menahan semua orang, jadi ukuran data dibatasi. |
| Markdown menjadi pohon data, lalu elemen React | Tidak ada HTML dari pesan yang dipasang ke halaman, sehingga tidak perlu pembersih HTML. |
| Jawaban yang mengalir disimpan di luar komponen React | Jawaban tetap berjalan saat pengguna membuka halaman lain. |
| Daftar berkas tampilan dibaca sekali saat mulai | Alamat dari peramban dicocokkan ke daftar, tidak pernah dijadikan jalur berkas. |

`node:sqlite` masih bertanda percobaan di Node 22, dan peringatannya dimatikan di skrip. Semua pemakaiannya ada di
`base/database.ts` dan `base/cli.ts`, jadi mudah diganti bila antarmukanya berubah.
