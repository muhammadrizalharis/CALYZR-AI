import { useRef, useState, type KeyboardEvent } from 'react'
import type { Credits, Model, ModelList } from '../../../shared/api.ts'
import { count } from '../base/format.ts'
import { useAction } from '../base/hooks.ts'
import { Icon } from '../base/icons.tsx'
import { Button, Checkbox, Notice } from '../base/ui.tsx'
import { api } from '../lib.ts'

interface Props {
  models: ModelList
  model: Model
  onModel: (id: string) => void
  credits: Credits | null
  running: boolean
  chatId: number | null
  text: string
  onText: (text: string) => void
  onSend: (text: string, useNotes: boolean) => Promise<void>
}

export function Composer({ models, model, onModel, credits, running, chatId, text, onText, onSend }: Props) {
  const [useNotes, setUseNotes] = useState(() => localStorage.getItem('pakai-catatan') !== 'tidak')
  const { busy, error, run } = useAction()
  const field = useRef<HTMLTextAreaElement>(null)
  const providers = [...new Set(models.models.map(({ provider }) => provider))]

  async function submit() {
    if (!text.trim() || busy || running) return
    if (await run(() => onSend(text, useNotes))) onText('')
    field.current?.focus()
  }

  function onKeyDown(event: KeyboardEvent) {
    // isComposing: Enter yang memilih huruf pada papan ketik Jepang atau Mandarin tidak mengirim pesan.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    void submit()
  }

  return (
    <form className="grid gap-2" onSubmit={(event) => { event.preventDefault(); void submit() }}>
      <Notice>{error}</Notice>
      <div className="rounded-2xl border border-line bg-panel p-2 focus-within:border-brand">
        <textarea
          ref={field}
          aria-label="Pertanyaan"
          placeholder={model.example ? `Misalnya: ${model.example}` : 'Tulis pertanyaan'}
          className="field-sizing-content max-h-60 min-h-10 w-full sm:min-h-14 resize-none bg-transparent px-2 py-1.5 text-base outline-none placeholder:text-muted"
          rows={1}
          maxLength={12_000}
          value={text}
          onChange={(event) => onText(event.target.value)}
          onKeyDown={onKeyDown}
          autoFocus
        />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <select
            aria-label="Model"
            className="max-w-34 sm:max-w-48 min-w-0 rounded-lg border border-line bg-ink px-2 py-1.5 text-sm"
            value={model.id}
            onChange={(event) => onModel(event.target.value)}
          >
            {providers.map((provider) => (
              <optgroup key={provider} label={provider}>
                {models.models.filter((item) => item.provider === provider).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </optgroup>
            ))}
          </select>
          <Checkbox
            label="Pakai catatan"
            checked={useNotes}
            onChange={(event) => {
              setUseNotes(event.target.checked)
              localStorage.setItem('pakai-catatan', event.target.checked ? 'ya' : 'tidak')
            }}
          />
          <div className="ml-auto">
            {running
              ? <Button variant="danger" onClick={() => run(() => api.stop(chatId!))}><Icon name="stop" />Stop</Button>
              : <Button type="submit" disabled={busy || !text.trim()}><Icon name="send" /><span className="max-sm:sr-only">Kirim</span></Button>}
          </div>
        </div>
      </div>
      <p className="px-2 text-xs text-muted">
        {model.description} {!model.language_model && 'Bukan model bahasa.'}
        {credits && ` Sisa kredit hari ini ${count(Math.max(credits.daily - credits.used, 0))}, tiap pertanyaan ${model.credits}.`}
        {models.unreachable.length > 0 && ` ${models.unreachable.join(', ')} sedang tidak bisa dihubungi.`}
      </p>
    </form>
  )
}
