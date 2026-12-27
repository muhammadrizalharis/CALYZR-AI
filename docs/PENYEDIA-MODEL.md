# Penyedia model

Aplikasi tidak tahu siapa yang menjawab. Ia hanya mengenal satu antarmuka kecil di
`server/src/providers/provider.ts`:

```ts
interface Provider {
  id: string              // awalan nomor model, misalnya "ollama"
  name: string            // nama yang dilihat pengguna
  languageModel: boolean  // false bila jawabannya dari aturan tetap
  credits: number         // kredit tiap pertanyaan
  models(): Promise<ProviderModel[]>
  reply(request: ReplyRequest): AsyncIterable<string>
}
```

`reply` menghasilkan jawaban sedikit demi sedikit. Menyimpan pesan, memotong kredit, mengirim ke peramban, dan tombol
Stop sudah diurus `server/src/chat/replies.ts`.

## Dua penyedia yang ada

| | Bawaan | Ollama |
|---|---|---|
| **Letak** | `providers/builtin/` | `providers/ollama.ts` |
| **Jenis** | Aturan tetap, **bukan** model bahasa | Model bahasa |
| **Butuh** | Tidak ada | `OLLAMA_URL` |
| **Kredit** | 1 | 5, bisa diubah |

Penyedia bawaan berisi lima asisten, ditambah **Serbaguna** yang memilih salah satunya:

| Asisten | Cara kerja | Batasnya |
|---|---|---|
| Kalkulator | Pengurai buatan sendiri, tanpa `eval` | Tidak mengenal variabel atau soal cerita |
| Pengubah satuan | Tabel satuan tetap | Kalimatnya harus berbentuk "10 km ke mil" |
| Peringkas | Memilih kalimat dengan cara TextRank | Tidak menulis kalimat baru |
| Statistik teks | Menghitung kata dan kalimat | Kalimat dipisah dengan aturan sederhana |
| Pencari catatan | Mengutip kalimat dari hasil [BM25](PENCARIAN.md) | Mencocokkan kata, bukan arti |

Jawabannya dikirim kata demi kata dengan jeda singkat, supaya cara kerja aliran dan tombol Stop bisa dicoba tanpa model
sungguhan. Jeda itu bisa dimatikan lewat `WORD_DELAY_MS=0`.

## Menyambungkan Ollama

```bash
ollama pull llama3.2
OLLAMA_URL=http://host.docker.internal:11434 ./scripts/mulai.sh
```

Di Linux, Ollama bawaannya hanya mendengarkan `127.0.0.1`, jadi container tidak bisa menjangkaunya. Atur `OLLAMA_HOST`
milik Ollama ke alamat jembatan Docker. Jangan membukanya ke jaringan luar, karena Ollama tidak meminta kata sandi.

Bila Ollama mati, penyedia bawaan tetap bekerja dan tampilannya memberi tahu.

> Penyedia Ollama diuji terhadap server tiruan di `server/tests/ollama.test.ts`, bukan terhadap setiap versi Ollama.

## Menambah penyedia

1. Buat berkas baru di `server/src/providers/`:

   ```ts
   import { ProviderError, type Provider } from './provider.ts'

   export function contoh(url: string): Provider {
     return {
       id: 'contoh',
       name: 'Contoh',
       languageModel: true,
       credits: 3,
       models: async () => [{ id: 'kecil', name: 'Contoh kecil', description: 'Model untuk mencoba.' }],
       async *reply({ model, turns, passages, signal }) {
         const response = await fetch(url, {
           method: 'POST',
           body: JSON.stringify({ model, turns, passages }),
           redirect: 'error',
           signal,
         })
         if (!response.ok) throw new ProviderError('Layanan contoh menolak permintaan.')
         const decoder = new TextDecoder()
         for await (const bytes of response.body!) yield decoder.decode(bytes, { stream: true })
       },
     }
   }
   ```

2. Baca alamatnya di `server/src/settings.ts` dengan `address(env, 'CONTOH_URL')`, lalu daftarkan di `Registry` di
   `server/src/app.ts`. Bila memakai kunci API, baca juga dari variabel lingkungan dan jangan pernah mengirimnya ke
   peramban.
3. Tulis pengujiannya terhadap server tiruan, seperti `server/tests/ollama.test.ts`.

## Yang wajib dipatuhi

- **Berhenti saat `signal` berbunyi.** Teruskan ke `fetch`, atau panggil `signal.throwIfAborted()` di dalam
  perulangan. Tanpa ini, tombol Stop hanya menghentikan tampilannya.
- **Alamat hanya dari pengaturan server,** tidak pernah dari isian pengguna. Pakai `redirect: 'error'`.
- **Kesalahan yang boleh dilihat pengguna** dilempar sebagai `ProviderError`. Yang lain dicatat di log server, dan
  pengguna hanya melihat "Model gagal menjawab."
- **Kutip catatan dengan nomornya,** misalnya [1], supaya sumbernya ditampilkan.
- **Jujur di `languageModel`.** Isinya ditampilkan ke pengguna.
