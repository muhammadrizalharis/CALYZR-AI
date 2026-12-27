# Panduan pengguna

## Membuat akun

Buka aplikasi, tekan **Belum punya akun? Daftar**, lalu isi nama dan kata sandi minimal 10 huruf. Bila
tombol itu tidak ada, pendaftaran sedang ditutup. Hubungi admin.

## Bertanya

1. Tekan **Percakapan baru**.
2. Pilih model di bawah kotak pertanyaan. **Serbaguna** memilih sendiri alat yang cocok.
3. Tulis pertanyaan, lalu tekan Enter. Shift + Enter membuat baris baru.

<img src="assets/chat.png" width="100%" alt="Halaman percakapan dengan jawaban yang menyebut catatan" />

Tombol **Stop** menghentikan pekerjaan di server, dan bagian yang sudah jadi tetap disimpan. Jawaban tetap berjalan
saat Anda membuka halaman lain, tetapi berhenti bila tabnya ditutup.

| Ingin | Tulis |
|---|---|
| Menghitung | `Hitung 15% dari 2.400.000` atau `akar(144) + 2^5` |
| Mengubah satuan | `10 km ke mil` atau `30 celsius ke fahrenheit` |
| Meringkas | `Ringkas:` lalu tempel teksnya |
| Statistik teks | `Statistik:` lalu tempel teksnya |
| Bertanya ke catatan | Kalimat biasa, dengan **Pakai catatan** dicentang |

Titik dibaca sebagai pemisah ribuan dan koma sebagai desimal. Hasil hitungan selalu menampilkan cara angkanya dibaca.
Pisahkan beberapa nilai dengan titik koma, misalnya `maks(3; 7,5)`.

> Selain model dari Ollama, yang menjawab adalah aturan tetap, bukan model bahasa. Percakapan bebas tidak akan dijawab.

Di HP, daftar percakapan dan menu lain dibuka lewat tombol **Menu**.

<img src="assets/hp.png" width="260" alt="Percakapan di layar HP" />

## Mengelola percakapan

Tombol di atas percakapan dipakai untuk menyematkan, mengganti nama, mengunduh sebagai Markdown, dan membuang. Yang
dibuang masuk ke **Sampah** dan bisa dipulihkan selama 30 hari. Kotak pencarian mencari di judul dan isi pesan.

## Catatan

Tulis hal yang ingin ditanyakan lagi nanti, misalnya jadwal atau aturan. Saat **Pakai catatan** dicentang, potongan
yang paling cocok ikut dikirim ke model. Bila dikutip, jawabannya memuat nomor seperti [1] dan tautan ke catatannya.

<img src="assets/catatan.png" width="100%" alt="Halaman catatan dengan hasil pencarian" />

Catatan yang dihapus tidak masuk sampah. Untuk memasukkan banyak berkas sekaligus, pakai `contoh/impor_catatan.py`.

## Kredit

Tiap pertanyaan memotong kredit sesuai modelnya. Sisanya tertulis di bawah kotak pertanyaan. Jatah kembali penuh pukul
00.00 UTC (08.00 WITA). Kredit dikembalikan bila model gagal sebelum sempat menjawab, tetapi tidak bila Anda menekan
Stop. Menghapus percakapan tidak mengembalikan kredit.

## Untuk admin

Menu **Admin** berisi tiga hal:

- **Jatah kredit** bawaan dan jatah khusus tiap orang, langsung berlaku setelah disimpan.
- **Pengguna:** mengubah peran atau menonaktifkan akun. Akun yang dinonaktifkan langsung keluar dari
  semua perangkat, dan jawabannya yang sedang berjalan dihentikan.
- **Catatan audit:** siapa melakukan apa, termasuk percobaan masuk yang gagal.

Admin bisa melihat jumlah pemakaian orang lain di **Laporan**, tetapi tidak bisa membaca percakapan atau catatannya
lewat aplikasi.

Admin dibuat, dan kata sandi yang lupa diganti, lewat terminal:

```bash
docker compose exec calyzr node server/src/cli.ts buat-admin NAMA_PENGGUNA "Nama Lengkap"
docker compose exec calyzr node server/src/cli.ts ganti-sandi NAMA_PENGGUNA
```

## Bila ada masalah

| Pesan atau masalah | Yang bisa dilakukan |
|---|---|
| "Terlalu banyak percobaan" | Tunggu 15 menit, lalu coba lagi. |
| "Sisa kredit Anda hari ini tidak cukup" | Pakai model yang lebih murah, tunggu besok, atau minta admin menaikkan jatah. |
| "Ollama sedang tidak bisa dihubungi" | Pastikan Ollama berjalan dan `OLLAMA_URL` benar. |
| "Alamat ini tidak dilayani" | Buka lewat alamat yang terdaftar di `ALLOWED_HOSTS`. |
| Lupa kata sandi | Minta admin menjalankan `ganti-sandi`. |
