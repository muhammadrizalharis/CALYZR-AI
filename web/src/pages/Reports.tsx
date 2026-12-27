import { useCallback, useState } from 'react'
import type { UsageRow } from '../../../shared/api.ts'
import type { User } from '../../../shared/base.ts'
import { count, day } from '../base/format.ts'
import { useData } from '../base/hooks.ts'
import { Icon } from '../base/icons.tsx'
import { PageBody } from '../base/Shell.tsx'
import { Card, Checkbox, Empty, Notice, Select } from '../base/ui.tsx'
import { api } from '../lib.ts'

/** Grafik batang. Nilai tiap harinya juga ada di tabel tersembunyi untuk pembaca layar. */
function DailyChart({ days }: { days: UsageRow[] }) {
  const highest = Math.max(...days.map(({ credits }) => credits), 1)
  const width = 100 / days.length
  return (
    <figure>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-44 w-full" aria-hidden="true">
        {days.map(({ label, credits }, i) => (
          <rect key={label} x={i * width + width * 0.15} y={40 - (credits / highest) * 38} width={width * 0.7} height={(credits / highest) * 38} className="fill-brand">
            <title>{`${day(label)}: ${credits} kredit`}</title>
          </rect>
        ))}
        <line x1="0" x2="100" y1="40" y2="40" className="stroke-line" strokeWidth="0.4" />
      </svg>
      <figcaption className="mt-1 flex justify-between text-xs text-muted">
        <span>{day(days[0]!.label)}</span>
        <span>tertinggi {count(highest)} kredit</span>
        <span>{day(days.at(-1)!.label)}</span>
      </figcaption>
      <table className="sr-only">
        <caption>Kredit per hari</caption>
        <tbody>{days.map(({ label, credits }) => <tr key={label}><th scope="row">{day(label)}</th><td>{credits}</td></tr>)}</tbody>
      </table>
    </figure>
  )
}

function UsageTable({ rows, heading }: { rows: UsageRow[]; heading: string }) {
  if (!rows.length) return <Empty>Belum ada pemakaian.</Empty>
  return (
    <div className="overflow-x-auto" tabIndex={0}>
      <table className="w-full text-sm">
        <thead className="text-left text-muted">
          <tr>
            <th scope="col" className="py-1.5 pr-4 font-normal">{heading}</th>
            <th scope="col" className="py-1.5 pr-4 text-right font-normal">Pertanyaan</th>
            <th scope="col" className="py-1.5 text-right font-normal">Kredit</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.label}>
              <td className="py-1.5 pr-4 break-all">{row.label}</td>
              <td className="py-1.5 pr-4 text-right">{count(row.questions)}</td>
              <td className="py-1.5 text-right">{count(row.credits)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Reports({ user }: { user: User }) {
  const [days, setDays] = useState(14)
  const [all, setAll] = useState(false)
  const { data, error } = useData(useCallback(() => api.usage(days, all), [days, all]))
  return (
    <PageBody title="Laporan pemakaian">
      <div className="flex flex-wrap items-end gap-4">
        <Select label="Rentang" value={days} onChange={(event) => setDays(Number(event.target.value))}>
          {[7, 14, 30, 90].map((option) => <option key={option} value={option}>{option} hari terakhir</option>)}
        </Select>
        {user.role === 'admin' && (
          <>
            <Checkbox label="Semua orang" checked={all} onChange={(event) => setAll(event.target.checked)} />
            <a className="inline-flex min-h-9 items-center gap-2 text-sm text-brand underline" href={`/api/usage/csv?days=${days}`} download>
              <Icon name="download" />Unduh CSV
            </a>
          </>
        )}
      </div>
      <Notice>{error}</Notice>
      {data && (
        <>
          <Card title="Kredit per hari"><DailyChart days={data.days} /></Card>
          <Card title="Menurut model"><UsageTable rows={data.models} heading="Model" /></Card>
          {all && <Card title="Menurut orang"><UsageTable rows={data.users} heading="Pengguna" /></Card>}
        </>
      )}
    </PageBody>
  )
}
