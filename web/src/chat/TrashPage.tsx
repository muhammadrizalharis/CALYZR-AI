import { useState } from 'react'
import type { ChatSummary } from '../../../shared/api.ts'
import { dateTime } from '../base/format.ts'
import { useAction, useData } from '../base/hooks.ts'
import { PageBody } from '../base/Shell.tsx'
import { Button, Card, Confirm, Empty, Notice } from '../base/ui.tsx'
import { api } from '../lib.ts'

export function TrashPage({ onChanged }: { onChanged: () => void }) {
  const { data, error, reload } = useData(api.trash)
  const [deleting, setDeleting] = useState<ChatSummary>()
  const action = useAction()
  const run = (work: () => Promise<unknown>) => action.run(async () => {
    await work()
    setDeleting(undefined)
    await reload()
    onChanged()
  })

  return (
    <PageBody title="Sampah">
      <Card>
        <p className="text-sm text-muted">Percakapan di sini dihapus sungguhan setelah 30 hari.</p>
        <Notice>{error || action.error}</Notice>
        {data?.length === 0 && <Empty>Sampah kosong.</Empty>}
        <ul className="divide-y divide-line">
          {data?.map((chat) => (
            <li key={chat.id} className="flex flex-wrap items-center gap-2 py-3">
              <p className="min-w-40 flex-1 break-words">
                {chat.title}
                <span className="block text-sm text-muted">Dibuang {dateTime(chat.deleted_at!)}</span>
              </p>
              <Button variant="quiet" disabled={action.busy} onClick={() => run(() => api.restoreChat(chat.id))}>Pulihkan</Button>
              <Button variant="danger" disabled={action.busy} onClick={() => setDeleting(chat)}>Hapus selamanya</Button>
            </li>
          ))}
        </ul>
      </Card>
      {deleting && (
        <Confirm title="Hapus selamanya?" action="Hapus" busy={action.busy} onClose={() => setDeleting(undefined)} onConfirm={() => run(() => api.deleteChat(deleting.id))}>
          “{deleting.title}” tidak bisa dikembalikan lagi.
        </Confirm>
      )}
    </PageBody>
  )
}
