# Pencarian catatan

Satu pertanyaan yang dijawab bagian ini: *dari semua catatan seseorang, potongan mana yang paling cocok dengan
kalimat yang ia ketik?* Jawabannya dihitung dengan BM25 di `server/src/knowledge/bm25.ts`, tanpa pustaka tambahan
dan tanpa model bahasa.

## Langkahnya

1. **Catatan dipecah** menjadi potongan sekitar 700 huruf di batas paragraf. Jawaban yang dikutip jadi pendek, dan
   catatan panjang tidak kalah hanya karena panjang.
2. **Teks dijadikan kata.** Kata umum seperti "yang" dan "apakah" dibuang. Imbuhan dipotong kasar, sehingga
   "meminjam", "dipinjam", dan "peminjaman" bertemu di "pinjam".
3. **Tiap potongan diberi nilai** untuk setiap kata di pertanyaan, lalu nilainya dijumlahkan.

## Rumusnya

```text
nilai = jumlah dari tiap kata:  kelangkaan × (n × 2,2) ÷ (n + 1,2 × (0,25 + 0,75 × panjang ÷ rata-rata panjang))
kelangkaan = ln(1 + (N − d + 0,5) ÷ (d + 0,5))
```

`n` adalah berapa kali kata itu muncul di potongan, `N` jumlah semua potongan, dan `d` jumlah potongan yang memuat
kata itu. Artinya dalam bahasa sehari-hari:

- Kata yang **jarang** ada di catatan lain lebih menentukan daripada kata yang ada di mana-mana.
- Kata yang **berulang** menambah nilai, tetapi makin lama makin sedikit.
- Potongan yang **panjang** dikurangi nilainya, karena peluangnya memuat kata apa pun memang lebih besar.
- Kata di **judul** dihitung dua kali.

## Seberapa baik hasilnya

Diukur dengan 20 catatan karangan dan 40 pertanyaan yang jawabannya sudah diketahui
(`server/tests/data/pencarian.json`). Pembandingnya hanya menghitung berapa kali kata di pertanyaan muncul.

```text
cara         urutan 1  tiga besar  MRR
hitung-kata  80%       95%         0.88
bm25         95%       98%         0.96
```

| Kolom | Arti |
|---|---|
| urutan 1 | Bagian pertanyaan yang catatan benarnya ada di urutan pertama |
| tiga besar | Bagian yang catatan benarnya ada di tiga teratas |
| MRR | Rata-rata dari 1 ÷ urutan; 1 berarti selalu di urutan pertama |

Dua pertanyaan yang meleset menunjukkan batasnya: "Kotak P3K" tidak cocok dengan catatan yang menulis "kotak obat",
dan "cara bergabung" tidak cocok dengan "pendaftaran anggota". BM25 mencocokkan kata, bukan arti.

> Contohnya kecil dan ditulis sendiri, jadi angkanya hanya berguna untuk menjaga agar perubahan kode tidak
> memperburuk hasil. Catatan Anda bisa memberi angka yang berbeda.

Pengujian otomatis gagal bila mutunya turun atau tabel di atas tidak lagi sama dengan hasil hitungan.

```bash
npm run mutu    # tabel di atas beserta pertanyaan yang meleset
```

## Dari potongan menjadi jawaban

Empat potongan teratas dikirim ke penyedia model dan diberi nomor [1] sampai [4]. Setelah jawabannya selesai, server
mencari nomor yang benar-benar disebut. Hanya itu yang ditampilkan sebagai sumber.

## Batasnya

- Paling banyak 200 catatan dan 300.000 huruf per orang. Indeksnya dibuat di memori saat pertama kali mencari, sekitar
  50 milidetik untuk catatan sebanyak itu, dan dibuang saat catatannya berubah.
- Pemotong imbuhannya kasar. Dua kata yang tidak serumpun kadang bertemu, dan sebagian bentuk tidak terpotong.
- Salah ketik tidak diperbaiki.
