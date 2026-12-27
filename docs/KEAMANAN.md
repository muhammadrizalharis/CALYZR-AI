# Keamanan

Cara melaporkan celah ada di [`SECURITY.md`](../SECURITY.md). Halaman ini menjelaskan apa yang sudah
dilindungi, bagaimana caranya, dan apa yang belum.

## Yang dilindungi

Letak ditulis relatif terhadap `server/src/`.

| Ancaman | Perlindungan | Letak |
|---|---|---|
| Menjalankan kode lewat pertanyaan | Hitungan dibaca pengurai sendiri yang hanya mengenal angka, operator, dan daftar fungsi tetap. Tidak ada `eval` atau pemanggilan program. | `providers/builtin/calculate.ts` |
| Memaksa server membuka alamat lain (SSRF) | Alamat Ollama hanya dari variabel lingkungan, dan pengalihan ditolak. Tautan di pesan tidak pernah dibuka server. | `providers/ollama.ts` |
| Melihat percakapan atau catatan orang lain | Setiap pencarian disaring menurut pemilik. "Milik orang lain" dan "tidak ada" dijawab sama. | `chat/`, `knowledge/` |
| Mengangkat diri menjadi admin | Isian yang tidak dikenal ditolak, termasuk `role` saat mendaftar. Hanya admin yang bisa mengubahnya, dan tercatat. | `base/fields.ts`, `base/routes/manage.ts` |
| Jalur yang lupa dijaga | Tiap jalur wajib menyebut siapa yang boleh. Pengujian gagal bila ada jalur terbuka yang tidak terdaftar. | `base/http.ts` |
| Kebocoran basis data | Kata sandi disimpan sebagai hash scrypt bergaram, token sesi sebagai sidik SHA-256. | `base/passwords.ts` |
| Menebak kata sandi | Dibatasi 5 kali gagal per akun dan 50 kali per alamat dalam 15 menit. Dihitung sebelum hash dimulai, supaya percobaan serentak tidak lolos. | `base/routes/auth.ts` |
| Mencari nama akun yang ada | Jawabannya sama untuk akun yang ada dan yang tidak ada, dan hash tetap dihitung supaya lamanya mirip. | `base/passwords.ts` |
| Permintaan dari situs lain (CSRF) | Cookie `SameSite=Strict`, ditambah header wajib yang tidak bisa dipasang situs lain. | `base/guard.ts` |
| Skrip yang disisipkan (XSS) | Markdown menjadi elemen React, tautan hanya http dan https, CSP hanya mengizinkan skrip milik aplikasi, dan cookie tidak terbaca skrip. | `web/src/markdown/`, `base/guard.ts` |
| Domain palsu ke komputer lokal (DNS rebinding) | Hanya nama di `ALLOWED_HOSTS` yang dilayani. | `base/guard.ts` |
| Mengambil berkas server | Hanya berkas yang terdaftar saat mulai yang disajikan. | `base/static.ts` |
| Rumus berbahaya di Excel | Sel CSV yang diawali tanda rumus dinetralkan. | `base/csv.ts` |
| Menghabiskan server | Batas ukuran permintaan, panjang pertanyaan dan jawaban, jawaban bersamaan, jumlah catatan, kredit harian, memori, dan jumlah proses. | `chat/`, `knowledge/`, `compose.yaml` |

Container berjalan sebagai pengguna biasa, tanpa hak istimewa, dan berkas aplikasinya hanya bisa dibaca. Pengujiannya
ada di `server/tests/`. Percobaan serangan terhadap container yang berjalan ada di `e2e/serangan.test.js`.

## Yang belum dilindungi

- **Tidak ada verifikasi email atau dua langkah.** Tutup pendaftaran dengan `ALLOW_REGISTRATION=false`
  bila tidak ingin orang mendaftar sendiri.
- **Saat mendaftar, nama yang sudah dipakai akan ditolak,** jadi keberadaan sebuah nama bisa dicoba
  dari sana. Pendaftaran dibatasi 10 kali per jam per alamat.
- **Orang lain bisa mengunci akun Anda selama 15 menit** dengan sengaja salah sandi lima kali. Sesi
  yang sudah terbuka tidak terpengaruh.
- **Hitungan percobaan disimpan di memori,** jadi kembali nol saat aplikasi dinyalakan ulang.
- **Pembatas per alamat menganggap tiap alamat IPv6 berbeda,** padahal satu orang bisa punya banyak.
- **Basis data tidak dienkripsi.** Siapa pun yang bisa membaca berkasnya, atau cadangannya, bisa membaca percakapan
  dan catatan.
- **Catatan audit bisa diubah** oleh orang yang punya akses langsung ke berkas basis data.
- **Mencari percakapan membaca semua pesan milik orang itu.** Ini makin lambat bila pesannya sangat banyak, dan
  selama itu orang lain ikut menunggu.
- **Isi catatan bisa memengaruhi jawaban model bahasa.** Berhati-hatilah menyimpan teks dari orang yang tidak Anda
  percaya sebagai catatan.

## Bila ingin dibuka ke jaringan

Bawaannya hanya bisa dibuka dari komputer yang menjalankannya. Sebelum mengubah itu:

1. Pasang proksi HTTPS di depan aplikasi, misalnya Caddy atau Nginx. Jangan membuka port aplikasi
   langsung ke jaringan.
2. Isi `COOKIE_SECURE=true` dan `ALLOWED_HOSTS` dengan domain Anda.
3. Isi `TRUSTED_PROXIES` dengan alamat proksi seperti yang terlihat oleh aplikasi. Tanpa ini, semua
   orang terhitung dari satu alamat.
4. Pertimbangkan `ALLOW_REGISTRATION=false`.
5. Jadwalkan `scripts/cadangkan.sh`, lalu coba pulihkan sekali.
