# API

> Berkas ini dibuat otomatis oleh `scripts/tulis-api.js`. Jangan disunting langsung.

- Semua jalur selain bertanda 🔓 butuh cookie sesi dari `POST /api/auth/login`. Tanda 🛡️ berarti khusus admin.
- Permintaan selain `GET` wajib menyertakan header `X-Requested-With: calyzr`, dan isinya dikirim sebagai JSON.
- Isian yang tidak dikenal ditolak. Kesalahan dikirim sebagai `{"detail": "pesan"}`.
- Bentuk jawabannya ada di `shared/base.ts` dan `shared/api.ts`. Contoh dari Python ada di `contoh/klien.py`.

## Sistem

### `GET /api/health` 🔓

Tanda bahwa aplikasi berjalan.

### `GET /api/models`

Model yang bisa dipakai, dan penyedia yang sedang tidak bisa dihubungi.

### `GET /api/credits`

Jatah kredit hari ini.

## Akun

### `GET /api/auth/config` 🔓

Apakah pendaftaran dibuka.

### `POST /api/auth/register` 🔓

Buat akun dan langsung masuk. Peran selalu pengguna biasa.

| Isian | Bentuk | Wajib |
|---|---|---|
| `username` | teks (3–32 huruf) | ya |
| `name` | teks (1–60 huruf) | ya |
| `password` | teks (10–128 huruf) | ya |

### `POST /api/auth/login` 🔓

Masuk. Sesinya disimpan di cookie.

| Isian | Bentuk | Wajib |
|---|---|---|
| `username` | teks (3–32 huruf) | ya |
| `password` | teks (1–128 huruf) | ya |

### `POST /api/auth/logout`

Akhiri sesi ini.

### `POST /api/auth/logout-others`

Akhiri semua sesi lain milik akun ini.

### `GET /api/auth/me`

Akun yang sedang masuk.

### `POST /api/auth/password`

Ganti kata sandi. Sesi di perangkat lain berakhir.

| Isian | Bentuk | Wajib |
|---|---|---|
| `old` | teks (1–128 huruf) | ya |
| `new` | teks (10–128 huruf) | ya |

### `POST /api/auth/remove`

Hapus akun sendiri beserta semua datanya.

| Isian | Bentuk | Wajib |
|---|---|---|
| `password` | teks (1–128 huruf) | ya |

## Percakapan

### `GET /api/chats`

Daftar percakapan. `q` mencari di judul dan isi, `trash` menampilkan isi sampah.

| Isian | Bentuk | Wajib |
|---|---|---|
| `q` | teks (0–100 huruf) | tidak |
| `trash` | ya/tidak | tidak |

### `POST /api/chats`

Buat percakapan. Bila ada yang masih kosong, yang itu dipakai lagi.

### `GET /api/chats/:id`

Satu percakapan beserta pesannya.

### `PUT /api/chats/:id`

Ganti nama atau sematkan.

| Isian | Bentuk | Wajib |
|---|---|---|
| `title` | teks (1–100 huruf) | ya |
| `pinned` | ya/tidak | ya |

### `POST /api/chats/:id/messages`

Kirim pertanyaan. Jawabannya mengalir sebagai `text/event-stream`: `start`, beberapa `text`, lalu `end`.

| Isian | Bentuk | Wajib |
|---|---|---|
| `text` | teks panjang (1–12000 huruf) | ya |
| `model` | teks (1–200 huruf) | ya |
| `use_notes` | ya/tidak | ya |

### `POST /api/chats/:id/stop`

Hentikan jawaban yang sedang berjalan. Pekerjaannya di server ikut berhenti.

### `GET /api/chats/:id/export`

Unduh sebagai Markdown.

### `DELETE /api/chats/:id`

Pindahkan ke sampah. Dihapus sungguhan setelah 30 hari.

### `POST /api/trash/:id/restore`

Pulihkan percakapan dari sampah.

### `DELETE /api/trash/:id`

Hapus selamanya dari sampah.

## Catatan

### `GET /api/notes`

Daftar catatan tanpa isinya.

### `POST /api/notes`

Tulis catatan baru.

| Isian | Bentuk | Wajib |
|---|---|---|
| `title` | teks (1–120 huruf) | ya |
| `body` | teks panjang (1–20000 huruf) | ya |

### `GET /api/notes/search`

Cari di catatan sendiri. Hasil diurutkan dari yang paling cocok.

| Isian | Bentuk | Wajib |
|---|---|---|
| `q` | teks (1–200 huruf) | ya |

### `GET /api/notes/:id`

Satu catatan.

### `PUT /api/notes/:id`

Ubah catatan.

| Isian | Bentuk | Wajib |
|---|---|---|
| `title` | teks (1–120 huruf) | ya |
| `body` | teks panjang (1–20000 huruf) | ya |

### `DELETE /api/notes/:id`

Hapus catatan.

## Laporan

### `GET /api/usage`

Pemakaian kredit. `all` menampilkan semua orang dan khusus admin.

| Isian | Bentuk | Wajib |
|---|---|---|
| `days` | bilangan (1–90) | ya |
| `all` | ya/tidak | tidak |

### `GET /api/usage/csv` 🛡️

Unduh pemakaian semua orang sebagai CSV.

| Isian | Bentuk | Wajib |
|---|---|---|
| `days` | bilangan (1–90) | ya |

## Pengelolaan

### `GET /api/manage/users` 🛡️

Semua akun.

### `PUT /api/manage/users/:id` 🛡️

Ubah peran atau aktifkan akun. Akun yang dinonaktifkan langsung keluar.

| Isian | Bentuk | Wajib |
|---|---|---|
| `role` | `user` atau `admin` | ya |
| `active` | ya/tidak | ya |

### `GET /api/manage/audit` 🛡️

Catatan audit terbaru.

| Isian | Bentuk | Wajib |
|---|---|---|
| `limit` | bilangan (1–500) | tidak |

### `GET /api/manage/credits` 🛡️

Jatah bawaan, serta jatah dan pemakaian hari ini tiap orang.

### `PUT /api/manage/credits` 🛡️

Ubah jatah bawaan. Langsung berlaku.

| Isian | Bentuk | Wajib |
|---|---|---|
| `daily` | bilangan (0–100000) | ya |

### `PUT /api/manage/credits/:id` 🛡️

Ubah jatah satu orang. `null` mengembalikannya ke jatah bawaan.

| Isian | Bentuk | Wajib |
|---|---|---|
| `daily` | bilangan (0–100000) atau null | ya |
