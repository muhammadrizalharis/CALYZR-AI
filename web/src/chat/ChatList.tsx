import { useCallback, useDeferredValue, useEffect, useState } from 'react'
import { useData } from '../base/hooks.ts'
import { Icon } from '../base/icons.tsx'
import { Notice } from '../base/ui.tsx'
import { api } from '../lib.ts'
import { useSettled } from './live.ts'

/** Isi bilah samping: percakapan baru, pencarian, dan daftarnya. `changed` naik setiap daftarnya perlu dibaca lagi. */
export function ChatList({ current, changed }: { current: number | null; changed: number }) {
  const [search, setSearch] = useState('')
  const wanted = useDeferredValue(search)
  const settled = useSettled()
  const { data, error, reload } = useData(useCallback(() => api.chats(wanted), [wanted]))
  useEffect(() => {
    if (settled || changed) void reload()
  }, [settled, changed, reload])

  return (
    <>
      <a href="#/" className="flex min-h-9 items-center justify-center gap-2 rounded-lg bg-brand px-3 text-sm font-semibold text-on-brand hover:brightness-110">
        <Icon name="plus" />Percakapan baru
      </a>
      <label className="flex items-center gap-2 rounded-lg border border-line bg-ink px-3 text-muted focus-within:border-brand">
        <Icon name="search" />
        <input
          type="search"
          aria-label="Cari percakapan"
          placeholder="Cari percakapan"
          maxLength={100}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="min-w-0 flex-1 bg-transparent py-1.5 text-base text-text outline-none sm:text-sm"
        />
      </label>
      <Notice>{error}</Notice>
      <nav aria-label="Percakapan" className="min-h-0 flex-1 overflow-y-auto">
        <ul className="grid gap-0.5">
          {data?.map((chat) => (
            <li key={chat.id} className="min-w-0">
              <a
                href={`#/chat/${chat.id}`}
                aria-current={chat.id === current ? 'page' : undefined}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-raised aria-[current]:bg-raised aria-[current]:text-brand"
              >
                <span className="min-w-0 flex-1 truncate">{chat.title}</span>
                {chat.pinned && <span className="text-accent"><Icon name="pin" className="size-3.5" /><span className="sr-only">Disematkan</span></span>}
              </a>
            </li>
          ))}
        </ul>
        {data?.length === 0 && (
          <p className="px-3 py-4 text-sm text-muted">{search ? 'Tidak ada yang cocok.' : 'Belum ada percakapan.'}</p>
        )}
      </nav>
    </>
  )
}
