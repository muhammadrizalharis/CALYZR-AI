import { useCallback, useEffect, useRef, useState } from 'react'
import type { Chat, Model } from '../../../shared/api.ts'
import { useAction, useData } from '../base/hooks.ts'
import { Icon } from '../base/icons.tsx'
import { Button, Input, Modal, Notice } from '../base/ui.tsx'
import { api } from '../lib.ts'
import { Composer } from './Composer.tsx'
import { ask, useLive, useSettled } from './live.ts'
import { MessageView } from './MessageView.tsx'
import { mergeMessages } from './stream.ts'

const EXAMPLES = ['Hitung 15% dari 2.400.000', 'Ubah 5 mil ke km', 'Berapa (125 + 75) × 12?', 'Kapan rapat bulanan diadakan?']

/** Di layar sempit hanya ikonnya yang terlihat, tetapi pembaca layar tetap membaca namanya. */
const Label = ({ children }: { children: string }) => <span className="max-sm:sr-only">{children}</span>

function Header({ chat, onChanged }: { chat: Chat; onChanged: () => void }) {
  const [renaming, setRenaming] = useState(false)
  const { busy, error, run } = useAction()
  const update = async (title: string, pinned: boolean) => {
    if (await run(() => api.updateChat(chat.id, title, pinned))) {
      setRenaming(false)
      onChanged()
    }
  }
  const discard = async () => {
    if (!(await run(() => api.trashChat(chat.id)))) return
    location.hash = '/'
    onChanged()
  }

  return (
    <header className="border-b border-line px-4 py-2">
      <div className="mx-auto flex max-w-3xl items-center gap-1">
        <h1 className="min-w-0 flex-1 truncate font-semibold" title={chat.title}>{chat.title}</h1>
        <Button variant="plain" aria-pressed={chat.pinned} disabled={busy} onClick={() => update(chat.title, !chat.pinned)}>
          <Icon name="pin" /><Label>{chat.pinned ? 'Lepas' : 'Sematkan'}</Label>
        </Button>
        <Button variant="plain" onClick={() => setRenaming(true)}><Icon name="edit" /><Label>Ganti nama</Label></Button>
        <a className="inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-text" href={`/api/chats/${chat.id}/export`} download>
          <Icon name="download" /><Label>Unduh</Label>
        </a>
        <Button variant="plain" disabled={busy} onClick={discard}><Icon name="trash" /><Label>Buang</Label></Button>
      </div>
      {!renaming && <Notice>{error}</Notice>}
      {renaming && (
        <Modal title="Ganti nama percakapan" onClose={() => setRenaming(false)}>
          <form
            className="grid gap-4 p-5"
            onSubmit={(event) => {
              event.preventDefault()
              void update(String(new FormData(event.currentTarget).get('title')), chat.pinned)
            }}
          >
            <Input label="Judul percakapan" name="title" defaultValue={chat.title} maxLength={100} required autoFocus />
            <Notice>{error}</Notice>
            <div className="flex justify-end gap-2">
              <Button variant="quiet" onClick={() => setRenaming(false)}>Batal</Button>
              <Button type="submit" disabled={busy}>Simpan nama</Button>
            </div>
          </form>
        </Modal>
      )}
    </header>
  )
}

function Welcome({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="grid justify-items-center gap-5 py-10 text-center">
      <img src="/logo.png" alt="" className="size-16 rounded-2xl" />
      <div>
        <h1 className="text-2xl font-bold">Apa yang ingin Anda kerjakan?</h1>
        <p className="mt-1 text-sm text-muted">Pilih contoh di bawah, atau tulis pertanyaan sendiri.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {EXAMPLES.map((example) => <Button key={example} variant="quiet" onClick={() => onPick(example)}>{example}</Button>)}
      </div>
    </div>
  )
}

/** `id` null berarti percakapan baru. Percakapannya dibuat saat pertanyaan pertama dikirim. */
export function ChatPage({ id, onChanged }: { id: number | null; onChanged: () => void }) {
  const live = useLive(id)
  const settled = useSettled()
  const chat = useData(useCallback(async () => (id === null ? null : api.chat(id)), [id]))
  const models = useData(api.models)
  const credits = useData(api.credits)
  const [modelId, setModelId] = useState(() => localStorage.getItem('model'))
  const [text, setText] = useState('')
  const bottom = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const follow = useRef(true)

  const messages = mergeMessages(chat.data?.messages ?? [], live)
  const running = messages.at(-1)?.status === 'running'
  const model: Model | undefined = models.data?.models.find((item) => item.id === modelId) ?? models.data?.models[0]
  const nameOf = (wanted: string | null) => models.data?.models.find((item) => item.id === wanted)?.name ?? wanted ?? ''

  const { reload } = chat
  const { reload: reloadCredits } = credits
  useEffect(() => {
    if (!settled) return
    void reload()
    void reloadCredits()
  }, [settled, reload, reloadCredits])

  // Ikuti jawaban yang bertambah, kecuali pembaca sedang menggulir ke atas.
  const length = messages.at(-1)?.content.length
  useEffect(() => {
    if (follow.current) bottom.current?.scrollIntoView({ block: 'end' })
  }, [messages.length, length])

  async function onSend(question: string, useNotes: boolean) {
    const chatId = id ?? (await api.createChat()).id
    follow.current = true
    await ask(chatId, question, model!.id, useNotes)
    if (id === null) location.hash = `/chat/${chatId}`
  }

  if (chat.error) return <div className="mx-auto max-w-3xl p-6"><Notice>{chat.error}</Notice></div>
  return (
    <div className="flex h-full min-h-0 flex-col">
      {chat.data && <Header chat={chat.data} onChanged={() => { void reload(); onChanged() }} />}
      <div
        ref={scroller}
        className="min-h-0 flex-1 overflow-y-auto px-4"
        onScroll={() => {
          const { scrollHeight, scrollTop, clientHeight } = scroller.current!
          follow.current = scrollHeight - scrollTop - clientHeight < 80
        }}
      >
        <div className="mx-auto grid max-w-3xl gap-6 py-6">
          {id === null && <Welcome onPick={setText} />}
          {messages.map((message) => <MessageView key={message.id} message={message} modelName={nameOf(message.model)} />)}
          <Notice>{live?.error}</Notice>
          <div ref={bottom} />
        </div>
      </div>
      <p className="sr-only" role="status">{live && !running ? 'Jawaban selesai.' : ''}</p>
      <div className="mx-auto w-full max-w-3xl px-4 pb-4">
        <Notice>{models.error}</Notice>
        {models.data && model && (
          <Composer
            models={models.data}
            model={model}
            onModel={(next) => { setModelId(next); localStorage.setItem('model', next) }}
            credits={credits.data}
            running={running}
            chatId={id}
            text={text}
            onText={setText}
            onSend={onSend}
          />
        )}
      </div>
    </div>
  )
}
