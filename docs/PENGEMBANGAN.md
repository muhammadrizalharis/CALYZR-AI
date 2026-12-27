# Pengembangan

Butuh Node.js 22.18 atau lebih baru, Python 3 untuk memeriksa contoh klien, dan Docker untuk uji alur.

```bash
./scripts/kembangkan.sh   # server di port 8000, tampilan di http://localhost:5173
./scripts/periksa.sh      # pemeriksaan sebelum mengirim perubahan
./scripts/uji-alur.sh     # alur lengkap dan percobaan serangan, di container sementara
```

Bila port itu sudah dipakai, isi `PORT` untuk server dan `PORT_TAMPILAN` untuk tampilan.

Uji alur butuh Chromium. Pasang dengan `npx playwright-core install chromium`, atau tunjuk yang sudah ada:

```bash
PERAMBAN=/usr/bin/chromium ./scripts/uji-alur.sh
```

## Letak perubahan

| Ingin mengubah | Mulai dari |
|---|---|
| Penyedia model | [`PENYEDIA-MODEL.md`](PENYEDIA-MODEL.md) |
| Asisten bawaan | `server/src/providers/builtin/assistants.ts` |
| Pencarian catatan | `server/src/knowledge/`, lalu jalankan `npm run mutu` |
| Jalur API dan isiannya | `routes.ts` di folder fiturnya, lalu `npm run api` |
| Halaman | `web/src/`, lalu daftarkan di `App.tsx` |
| Akun, sesi, dan komponen dasar | `server/src/base/` dan `web/src/base/` |

## Kebiasaan di kode ini

- TypeScript dijalankan langsung oleh Node, jadi hanya sintaks yang bisa dihapus yang dipakai: tanpa `enum`, dan impor
  menyebut akhiran `.ts`.
- `routes.ts` memeriksa hak dan membentuk jawaban. Aturan yang rumit ada di berkas lain di folder yang sama.
- `base/` tidak boleh mengimpor dari folder fitur.
- Semua jalur API baru wajib masuk. Pengujian gagal bila ada jalur terbuka yang tidak terdaftar.
- Pesan kesalahan untuk pengguna ditulis dalam bahasa Indonesia.
- Pertanyaan bisa sepanjang 12.000 huruf dan sengaja dibuat jahat. Pola yang bisa lambat diuji dengan masukan
  seperti itu.

## Mengubah tabel

Edisi ini belum memakai migrasi. Tabel baru dibuat otomatis dari `schema.sql`, tetapi perubahan pada tabel yang sudah
ada tidak. Saat mengembangkan, hapus `calyzr.db` agar dibuat ulang. Bila datanya sudah dipakai orang, tambahkan migrasi
lebih dulu.

## Mencadangkan dan memulihkan

```bash
./scripts/cadangkan.sh                          # ke folder cadangan/
./scripts/pulihkan.sh cadangan/calyzr-....db    # data sekarang dicadangkan dulu
```

Jangan meng-commit folder `cadangan/`. Isinya data pengguna.
