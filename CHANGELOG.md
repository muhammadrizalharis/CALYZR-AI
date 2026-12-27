# Catatan perubahan

## Belum dirilis

- Tanpa Docker, server kini hanya mendengarkan di komputer sendiri. Sebelumnya terbuka ke seluruh jaringan. Atur
  `LISTEN_ADDRESS` bila memang ingin dibuka. Pemasangan dengan Docker tidak terpengaruh.
- Dua cadangan yang dibuat dalam detik yang sama tidak lagi saling menimpa.

## 1.0.0

Rilis pertama edisi terbuka.

- Chat dengan jawaban mengalir, tombol Stop yang menghentikan pekerjaan di server, pencarian, sampah, dan unduhan
  Markdown.
- Penyedia bawaan berbasis aturan: kalkulator, pengubah satuan, peringkas, statistik teks, dan pencari catatan.
- Penyedia Ollama yang bisa disambungkan lewat `OLLAMA_URL`.
- Catatan dengan pencarian BM25 dan jawaban yang menyebut sumbernya.
- Akun, peran admin, kredit harian, laporan CSV, dan catatan audit.
- Skrip untuk memasang, memeriksa, mencadangkan, dan memulihkan.
