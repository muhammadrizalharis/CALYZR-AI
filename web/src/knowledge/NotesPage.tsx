import { useCallback, useState, type FormEvent } from 'react'
import type { Note, NoteMatch } from '../../../shared/api.ts'
import { count, dateTime } from '../base/format.ts'
import { useAction, useData } from '../base/hooks.ts'
import { Icon } from '../base/icons.tsx'
import { PageBody } from '../base/Shell.tsx'
import { Button, Card, Confirm, Empty, Input, Notice, TextArea } from '../base/ui.tsx'
import { api } from '../lib.ts'

function NoteForm({ note }: { note: Note | null }) {
  const [saved, setSaved] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const { busy, error, run } = useAction()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSaved(await run(async () => {
      const { id } = await api.saveNote(note?.id ?? null, String(form.get('title')), String(form.get('body')))
      if (!note) location.hash = `/catatan/${id}`
    }))
  }

  async function remove() {
    if (await run(() => api.deleteNote(note!.id))) location.hash = '/catatan'
    else setDeleting(false)
  }

  return (
    <form className="grid gap-3" onSubmit={submit} onChange={() => setSaved(false)}>
      <Input label="Judul" name="title" defaultValue={note?.title} maxLength={120} required />
      <TextArea label="Isi (paling banyak 20.000 huruf)" name="body" rows={16} defaultValue={note?.body} maxLength={20_000} required />
      <Notice>{error}</Notice>
      <Notice tone="success">{saved && 'Catatan disimpan.'}</Notice>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>Simpan</Button>
        {note && <Button variant="danger" disabled={busy} onClick={() => setDeleting(true)}><Icon name="trash" />Hapus</Button>}
      </div>
      {deleting && (
        <Confirm title="Hapus catatan ini?" action="Hapus catatan" busy={busy} onClose={() => setDeleting(false)} onConfirm={remove}>
          Catatan tidak masuk sampah dan tidak bisa dikembalikan.
        </Confirm>
      )}
    </form>
  )
}

/** `id` null berarti catatan baru. */
function NoteEditor({ id }: { id: number | null }) {
  const { data, error } = useData(useCallback(async () => (id === null ? null : api.note(id)), [id]))
  return (
    <PageBody title={id === null ? 'Catatan baru' : 'Ubah catatan'} action={<a className="text-sm text-brand underline" href="#/catatan">Semua catatan</a>}>
      <Card>
        <Notice>{error}</Notice>
        {(id === null || data) && <NoteForm note={data} />}
      </Card>
    </PageBody>
  )
}

function Search() {
  const [matches, setMatches] = useState<NoteMatch[]>()
  const { busy, error, run } = useAction()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = String(new FormData(event.currentTarget).get('q'))
    void run(async () => setMatches(await api.searchNotes(query)))
  }

  return (
    <Card title="Cari di catatan">
      <form className="flex items-end gap-2" onSubmit={submit}>
        <div className="flex-1"><Input label="Kata atau pertanyaan" name="q" type="search" maxLength={200} required /></div>
        <Button type="submit" disabled={busy}><Icon name="search" />Cari</Button>
      </form>
      <Notice>{error}</Notice>
      {matches?.length === 0 && <Empty>Tidak ada catatan yang cocok.</Empty>}
      <ol className="mt-3 grid gap-3" aria-label="Hasil pencarian">
        {matches?.map((match, i) => (
          <li key={i} className="border-l-2 border-accent pl-3">
            <a href={`#/catatan/${match.note_id}`} className="font-medium text-brand underline">{match.title}</a>
            <span className="text-xs text-muted"> · nilai {count(Math.round(match.score * 100) / 100)}</span>
            <p className="line-clamp-3 text-sm break-words">{match.excerpt}</p>
          </li>
        ))}
      </ol>
    </Card>
  )
}

function NoteList() {
  const { data, error } = useData(api.notes)
  return (
    <PageBody
      title="Catatan"
      action={(
        <a href="#/catatan/baru" className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-brand px-3 text-sm font-semibold text-on-brand hover:brightness-110">
          <Icon name="plus" />Catatan baru
        </a>
      )}
    >
      <p className="text-sm text-muted">Isi catatan dipakai untuk menjawab bila “Pakai catatan” dicentang. Hanya Anda yang bisa melihatnya.</p>
      <Search />
      <Card title="Semua catatan">
        <Notice>{error}</Notice>
        {data?.length === 0 && <Empty>Belum ada catatan.</Empty>}
        <ul className="divide-y divide-line">
          {data?.map((note) => (
            <li key={note.id}>
              <a href={`#/catatan/${note.id}`} className="flex flex-wrap items-baseline justify-between gap-x-4 rounded-lg px-2 py-2.5 hover:bg-raised">
                <span className="min-w-0 font-medium break-words">{note.title}</span>
                <span className="text-sm text-muted">{count(note.size)} huruf · {dateTime(note.updated_at)}</span>
              </a>
            </li>
          ))}
        </ul>
      </Card>
    </PageBody>
  )
}

export function NotesPage({ item }: { item: string | undefined }) {
  if (item === undefined) return <NoteList />
  return <NoteEditor key={item} id={item === 'baru' ? null : Number(item)} />
}
