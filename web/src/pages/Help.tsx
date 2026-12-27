import type { ReactNode } from 'react'
import { useData } from '../base/hooks.ts'
import { PageBody } from '../base/Shell.tsx'
import { Card } from '../base/ui.tsx'
import { api } from '../lib.ts'

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="rounded border border-line bg-raised px-1.5 py-0.5 text-xs">{children}</kbd>
)

export function Help() {
  const { data } = useData(api.models)
  return (
    <PageBody title="Bantuan">
      <Card title="Bertanya">
        <ul className="grid list-disc gap-2 pl-5 text-sm">
          <li>Tekan <Key>Enter</Key> untuk mengirim, dan <Key>Shift</Key> + <Key>Enter</Key> untuk baris baru.</li>
          <li>Tombol <b>Stop</b> menghentikan pekerjaan di server. Bagian yang sudah jadi tetap disimpan.</li>
          <li>Jawaban tetap berjalan saat Anda membuka halaman lain, tetapi berhenti bila tabnya ditutup.</li>
          <li>Jawaban bisa salah. Periksa lagi hal yang penting.</li>
        </ul>
      </Card>
      <Card title="Model yang tersedia">
        <dl className="grid gap-3 text-sm">
          {data?.models.map((model) => (
            <div key={model.id}>
              <dt className="font-medium">{model.name} <span className="font-normal text-muted">· {model.provider} · {model.credits} kredit</span></dt>
              <dd className="text-muted">
                {model.description} {!model.language_model && 'Berbasis aturan, bukan model bahasa.'}
                {model.example && <> Contoh: “{model.example}”</>}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card title="Catatan">
        <p className="text-sm">
          Tulis catatan di menu Catatan, lalu centang <b>Pakai catatan</b> saat bertanya. Potongan yang paling cocok dikirim
          ke model. Bila dikutip, nomornya muncul di jawaban, misalnya [1], beserta tautan ke catatannya.
        </p>
      </Card>
      <Card title="Kredit">
        <p className="text-sm">
          Tiap pertanyaan memotong kredit sesuai modelnya. Jatah kembali penuh pukul 00.00 UTC, yaitu 08.00 WITA. Kredit
          dikembalikan bila model gagal sebelum sempat menjawab, tetapi tidak bila Anda menekan Stop.
        </p>
      </Card>
    </PageBody>
  )
}
