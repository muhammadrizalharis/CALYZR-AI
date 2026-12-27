<div align="center">

<img src="docs/assets/readme-hero.svg" width="100%" alt="CALYZR.AI — Neural Workspace, edisi terbuka" />

[![License](https://img.shields.io/badge/LICENSE-MIT-0A0A0F?style=for-the-badge&labelColor=FF2EC4)](LICENSE)
<img src="https://img.shields.io/badge/SELF--HOSTED-100%25-0A0A0F?style=for-the-badge&labelColor=00F0FF" alt="Dijalankan sendiri" />
<img src="https://img.shields.io/badge/KUNCI_API-TIDAK_PERLU-0A0A0F?style=for-the-badge&labelColor=B026FF" alt="Tidak perlu kunci API" />

![TypeScript](https://img.shields.io/badge/TypeScript-0A0A0F?style=for-the-badge&logo=typescript&logoColor=3178C6)
![Node.js](https://img.shields.io/badge/Node.js-0A0A0F?style=for-the-badge&logo=nodedotjs&logoColor=5FA04E)
![React](https://img.shields.io/badge/React-0A0A0F?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-0A0A0F?style=for-the-badge&logo=vite&logoColor=646CFF)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0A0A0F?style=for-the-badge&logo=tailwindcss&logoColor=06B6D4)
![SQLite](https://img.shields.io/badge/SQLite-0A0A0F?style=for-the-badge&logo=sqlite&logoColor=74C0FC)
![Docker](https://img.shields.io/badge/Docker-0A0A0F?style=for-the-badge&logo=docker&logoColor=2496ED)

</div>

# CALYZR.AI

Ruang kerja chat AI yang **dijalankan sendiri**: satu antarmuka untuk beberapa model, dengan jawaban yang mengalir,
catatan sebagai sumber jawaban, dan jatah harian per orang.

Repositori ini adalah **edisi terbuka**, ditulis terpisah dari awal supaya cara kerjanya mudah dipelajari. Ia langsung
bisa dipakai tanpa internet, GPU, atau kunci API.

> Penyedia bawaannya **bukan model bahasa**, melainkan beberapa asisten berbasis aturan: menghitung, mengubah satuan,
> meringkas, dan mengutip catatan Anda. Untuk percakapan bebas, sambungkan [Ollama](docs/PENYEDIA-MODEL.md).

<img src="docs/assets/chat.png" width="100%" alt="Percakapan dengan jawaban yang menyebut catatan sebagai sumbernya" />

## Bedanya dengan versi asli

| | Edisi terbuka ini | Versi asli |
|---|---|---|
| **Kode** | Terbuka, di repositori ini | Privat |
| **Model** | Asisten berbasis aturan, dan Ollama bila disambungkan | Model cloud, lokal, dan gambar |
| **Agent dan lampiran** | Tidak ada | Ada |
| **Pencarian catatan** | Mencocokkan kata (BM25) | Mencocokkan arti |
| **Data** | Satu berkas SQLite | Beberapa layanan data |
| **Akses** | Akun sendiri, di komputer sendiri | Khusus undangan |

## Fitur

| Kelompok | Fitur |
|---|---|
| 💬 Chat | Jawaban mengalir, tombol **Stop** yang menghentikan pekerjaan di server, Markdown, cari, sematkan, ganti nama, sampah, unduh sebagai Markdown |
| 🧩 Model | Asisten bawaan dan Ollama di balik satu antarmuka kecil, sehingga penyedia lain mudah ditambah |
| 📚 Catatan | Pencarian BM25 buatan sendiri, jawaban menyebut catatan yang dikutip |
| 💳 Jatah | Kredit harian bawaan dan khusus per orang, laporan pemakaian, unduhan CSV |
| 🛡️ Keamanan | Hash scrypt, pembatas percobaan, anti-CSRF, CSP ketat, catatan audit |
| 📱 Tampilan | Bahasa Indonesia, tema gelap dan terang, bisa dipakai di HP dan dengan papan ketik |

<table>
<tr>
<td width="50%"><img src="docs/assets/stop.png" alt="Jawaban yang sedang mengalir dengan tombol Stop" /></td>
<td width="50%"><img src="docs/assets/catatan.png" alt="Halaman catatan dengan hasil pencarian" /></td>
</tr>
<tr>
<td width="50%"><img src="docs/assets/laporan.png" alt="Laporan pemakaian kredit" /></td>
<td width="50%"><img src="docs/assets/admin.png" alt="Halaman admin: jatah kredit dan pengguna" /></td>
</tr>
</table>

## Mulai Cepat

Cukup dengan Docker:

```bash
git clone https://github.com/muhammadrizalharis/CALYZR-AI.git
cd CALYZR-AI
./scripts/mulai.sh admin
```

Skrip itu membangun aplikasi, menunggu sampai siap, lalu meminta kata sandi untuk admin pertama.
Buka **http://localhost:8000**.

**Berisi data contoh**

```bash
./scripts/mulai.sh --contoh   # kata sandi akunnya hanya ditampilkan sekali
```

**Dengan Ollama**

```bash
OLLAMA_URL=http://host.docker.internal:port_ollama ./scripts/mulai.sh
```

**Pengembangan, tanpa Docker** (butuh Node.js 22.18 atau lebih baru)

```bash
./scripts/kembangkan.sh
```

## Arsitektur

```mermaid
flowchart TD
    U["Pengguna (peramban)"] -->|"/api, SSE"| WEB["Server Node.js"]
    WEB --> JAWAB["Pengatur jawaban · Stop · kredit"]
    WEB --> DB[("SQLite")]
    JAWAB --> CARI["Pencarian catatan · BM25"]
    CARI --> DB
    JAWAB --> P{"Antarmuka penyedia"}
    P --> B["Bawaan · berbasis aturan"]
    P -.->|"opsional"| OLL["Ollama"]
```

## Teknologi

| Lapisan | Teknologi |
|---|---|
| Tampilan | React 19, Vite 8, Tailwind CSS 4 |
| Server | Node.js tanpa dependensi: `node:http`, `node:sqlite`, `node:crypto` |
| Bahasa | TypeScript, dijalankan langsung tanpa langkah kompilasi di server |
| Data | SQLite |
| Pemasangan | Docker Compose |
| Pengujian | `node:test`, Playwright |

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [Panduan pengguna](docs/PANDUAN-PENGGUNA.md) | Bertanya, catatan, kredit, dan tugas admin |
| [Penyedia model](docs/PENYEDIA-MODEL.md) | Cara kerja penyedia bawaan, menyambungkan Ollama, dan menambah penyedia |
| [Pencarian](docs/PENCARIAN.md) | Cara kerja BM25 dan ukuran mutunya |
| [Arsitektur](docs/ARSITEKTUR.md) | Perjalanan sebuah pertanyaan dan alasan rancangannya |
| [API](docs/API.md) | Semua jalur API |
| [Keamanan](docs/KEAMANAN.md) | Yang dilindungi dan yang belum |
| [Pengaturan](docs/PENGATURAN.md) | Semua variabel lingkungan dan batas |
| [Pengembangan](docs/PENGEMBANGAN.md) | Menjalankan, menguji, dan mengubah kode |

## Struktur Proyek

```text
server/src/
  base/         akun, sesi, keamanan, basis data, dan peladen HTTP
  chat/         percakapan, jawaban mengalir, dan kredit
  knowledge/    catatan dan pencarian BM25
  providers/    antarmuka penyedia, penyedia bawaan, dan Ollama
  reports/      laporan pemakaian
server/tests/   pengujian server
web/src/        tampilan React
web/tests/      pengujian perender Markdown dan pembaca aliran
shared/         bentuk data yang dipakai server dan tampilan
e2e/            uji alur lewat peramban dan percobaan serangan
contoh/         klien API dan pengimpor catatan dalam Python
scripts/        memasang, memeriksa, dan mencadangkan
docs/           penjelasan rancangan dan API
```

## Pengujian

```bash
./scripts/periksa.sh    # tipe, pengujian, dokumentasi API, dan dependensi
./scripts/uji-alur.sh   # alur lengkap dan percobaan serangan terhadap container
```

## Berkontribusi

Laporan masalah dan perbaikan dipersilakan. Baca [`CONTRIBUTING.md`](CONTRIBUTING.md) terlebih dahulu.
Untuk celah keamanan, ikuti [`SECURITY.md`](SECURITY.md).

## Lisensi

| | |
|---|---|
| 🔓 **Kode di repositori ini** | Lisensi [MIT](LICENSE), bebas dipakai dan diubah. |
| 🔒 **Versi asli** | © 2026 Muhammad Rizal Haris. Privat, dan bukan bagian dari repositori ini. |
| 🏷️ **Nama, banner & logo** | CALYZR dan logonya tetap milik pemiliknya, tidak termasuk lisensi MIT. |

<div align="center">

<sub>© 2026 CALYZR.AI · Muhammad Rizal Haris</sub>

</div>
