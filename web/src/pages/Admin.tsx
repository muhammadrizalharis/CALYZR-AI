import { useState, type FormEvent } from 'react'
import type { UserCredits } from '../../../shared/api.ts'
import type { User } from '../../../shared/base.ts'
import { Audit } from '../base/Audit.tsx'
import { count } from '../base/format.ts'
import { useAction, useData } from '../base/hooks.ts'
import { PageBody } from '../base/Shell.tsx'
import { Button, Card, Input, Meter, Notice } from '../base/ui.tsx'
import { Users } from '../base/Users.tsx'
import { api } from '../lib.ts'

function DefaultAllowance({ daily, onSaved }: { daily: number; onSaved: () => void }) {
  const [saved, setSaved] = useState(false)
  const { busy, error, run } = useAction()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = Number(new FormData(event.currentTarget).get('daily'))
    const done = await run(() => api.setDefaultDaily(value))
    setSaved(done)
    if (done) onSaved()
  }

  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={submit} onChange={() => setSaved(false)}>
      <Input label="Kredit per hari untuk semua orang" name="daily" type="number" min={0} max={100_000} defaultValue={daily} required />
      <Button type="submit" disabled={busy}>Simpan jatah</Button>
      <Notice>{error}</Notice>
      <Notice tone="success">{saved && 'Jatah baru langsung berlaku.'}</Notice>
    </form>
  )
}

function PersonalAllowance({ user, busy, onSave }: { user: UserCredits; busy: boolean; onSave: (daily: number | null) => void }) {
  return (
    <li className="grid items-end gap-3 py-3 sm:grid-cols-[1fr_auto]">
      <div className="min-w-0">
        <p className="mb-1 flex flex-wrap justify-between gap-x-3 text-sm">
          <span className="break-words">{user.name} <span className="text-muted">({user.username})</span></span>
          <span className="text-muted">{count(user.used)} dari {count(user.daily)} terpakai hari ini</span>
        </p>
        <Meter label={`Kredit terpakai ${user.username}`} value={user.used} max={user.daily} />
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          onSave(Number(new FormData(event.currentTarget).get('daily')))
        }}
      >
        <div className="w-32"><Input label={`Jatah ${user.username}`} name="daily" type="number" min={0} max={100_000} defaultValue={user.daily} key={user.daily} required /></div>
        <Button type="submit" variant="quiet" disabled={busy}>Atur</Button>
        <Button variant="plain" disabled={busy || !user.custom} onClick={() => onSave(null)}>Pakai bawaan</Button>
      </form>
    </li>
  )
}

function Allowances() {
  const { data, error, reload } = useData(api.allowances)
  const action = useAction()
  if (!data) return <Notice>{error}</Notice>
  return (
    <>
      <DefaultAllowance daily={data.daily} onSaved={reload} />
      <Notice>{action.error}</Notice>
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {data.users.map((user) => (
          <PersonalAllowance
            key={user.id}
            user={user}
            busy={action.busy}
            onSave={(daily) => action.run(async () => {
              await api.setDaily(user.id, daily)
              await reload()
            })}
          />
        ))}
      </ul>
    </>
  )
}

export function Admin({ me }: { me: User }) {
  return (
    <PageBody title="Admin">
      <Card title="Jatah kredit"><Allowances /></Card>
      <Card title="Pengguna"><Users me={me} /></Card>
      <Card title="Catatan audit"><Audit /></Card>
    </PageBody>
  )
}
