# Pengaturan

Semua pengaturan dibaca dari variabel lingkungan saat aplikasi dinyalakan. Nilai yang salah membuat aplikasi
berhenti dengan pesan yang menyebut nama variabelnya.

```bash
PORT=8080 ALLOW_REGISTRATION=false ./scripts/mulai.sh
```

| Variabel | Bawaan | Arti |
|---|---|---|
| `PORT` | `8000` | Port di komputer Anda. Hanya dibuka di `127.0.0.1`. |
| `LISTEN_ADDRESS` | `127.0.0.1` | Alamat yang didengarkan bila dijalankan tanpa Docker. Di container selalu `0.0.0.0`, dan yang membatasinya adalah `compose.yaml`. |
| `OLLAMA_URL` | kosong | Alamat Ollama. Kosong berarti hanya penyedia bawaan yang ada. |
| `OLLAMA_CREDITS` | `5` | Kredit tiap pertanyaan ke Ollama (1–1000). |
| `WORD_DELAY_MS` | `20` | Jeda antarkata pada jawaban penyedia bawaan (0–1000). |
| `SESSION_HOURS` | `12` | Lama sesi sebelum harus masuk lagi (1–168). |
| `COOKIE_SECURE` | `false` | Isi `true` bila dibuka lewat HTTPS. |
| `ALLOW_REGISTRATION` | `true` | Apakah orang boleh mendaftar sendiri. |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1` | Nama yang dilayani, dipisah koma, tanpa port. |
| `TRUSTED_PROXIES` | kosong | Alamat proksi yang header `X-Forwarded-For`-nya dipercaya. |
| `DATABASE_PATH` | `calyzr.db` | Letak berkas basis data. Di container selalu `/data/calyzr.db`. |

Jatah kredit tidak diatur di sini, tetapi di menu **Admin**, karena bisa berubah tanpa menyalakan ulang.

## Batas yang ditulis di kode

| Batas | Nilai | Letak |
|---|---|---|
| Panjang pertanyaan | 12.000 huruf | `server/src/chat/routes.ts` |
| Pertanyaan per menit per orang | 30 | `server/src/chat/routes.ts` |
| Panjang jawaban | 100.000 huruf | `server/src/chat/replies.ts` |
| Percakapan yang dikirim ke model | 24.000 huruf terakhir | `server/src/chat/replies.ts` |
| Jawaban berjalan bersamaan per orang | 2 | `server/src/chat/replies.ts` |
| Umur isi sampah | 30 hari | `server/src/chat/chats.ts` |
| Lama menunggu Ollama | 5 menit | `server/src/providers/ollama.ts` |
| Catatan per orang | 200 catatan, 300.000 huruf | `server/src/knowledge/notes.ts` |
| Ukuran permintaan | 128 KB | `server/src/base/guard.ts` |
