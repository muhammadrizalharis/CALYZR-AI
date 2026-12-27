import { useState, type FormEvent, type ReactNode } from 'react'
import type { User } from '../../../shared/base.ts'
import { baseApi } from './api.ts'
import { useAction, useData } from './hooks.ts'
import { Button, Card, Input, Notice } from './ui.tsx'

export function Login({ brand, tagline, onSignedIn }: { brand: ReactNode; tagline: string; onSignedIn: (user: User) => void }) {
  const [registering, setRegistering] = useState(false)
  const { data: config } = useData(baseApi.config)
  const { busy, error, run } = useAction()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '')
    const username = value('username').trim().toLowerCase()
    void run(async () => {
      onSignedIn(registering
        ? await baseApi.register(username, value('name'), value('password'))
        : await baseApi.login(username, value('password')))
    })
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-5 px-4 py-10">
      <div className="grid justify-items-center gap-2 text-center">
        <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-wide">{brand}</h1>
        <p className="text-muted">{tagline}</p>
      </div>
      <Card title={registering ? 'Buat akun' : 'Masuk'}>
        <form className="grid gap-3" onSubmit={submit}>
          <Input label="Nama pengguna" name="username" autoComplete="username" autoCapitalize="none" required />
          {registering && <Input label="Nama lengkap" name="name" autoComplete="name" required />}
          <Input
            label={registering ? 'Kata sandi (minimal 10 huruf)' : 'Kata sandi'}
            name="password"
            type="password"
            autoComplete={registering ? 'new-password' : 'current-password'}
            minLength={registering ? 10 : undefined}
            required
          />
          <Notice>{error}</Notice>
          <Button type="submit" disabled={busy}>{registering ? 'Daftar' : 'Masuk'}</Button>
        </form>
      </Card>
      {config?.allow_registration && (
        <Button variant="quiet" onClick={() => setRegistering(!registering)}>
          {registering ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}
        </Button>
      )}
    </main>
  )
}
