import { useEffect, useState, type ReactNode } from 'react'
import type { User } from '../../../shared/base.ts'
import { Icon } from './icons.tsx'
import { useTheme } from './theme.ts'
import { Button, Modal } from './ui.tsx'

export interface Page {
  route: string
  label: string
  adminOnly?: boolean
}

interface Props {
  brand: ReactNode
  pages: Page[]
  user: User
  route: string
  /** Isi tambahan di bilah samping, di atas menu. */
  sidebar?: ReactNode
  onLogout: () => void
  children: ReactNode
}

/** Kerangka halaman: bilah samping di layar lebar, dan laci di layar sempit. */
export function Shell({ brand, pages, user, route, sidebar, onLogout, children }: Props) {
  const [open, setOpen] = useState(false)
  const [light, toggleTheme] = useTheme()
  const key = location.hash
  useEffect(() => setOpen(false), [key])

  const panel = (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3">
      <a href="#/" className="flex items-center gap-2 px-1 py-1 text-lg font-extrabold tracking-wide">{brand}</a>
      <div className="flex min-h-0 flex-1 flex-col gap-2">{sidebar}</div>
      <nav aria-label="Menu utama" className="grid grid-cols-2 gap-1 border-t border-line pt-3">
        {pages.filter((page) => !page.adminOnly || user.role === 'admin').map((page) => (
          <a
            key={page.route}
            href={`#/${page.route}`}
            aria-current={route === page.route ? 'page' : undefined}
            className="rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-raised hover:text-text aria-[current]:bg-raised aria-[current]:text-brand"
          >
            {page.label}
          </a>
        ))}
      </nav>
      <div className="flex items-center gap-1 border-t border-line pt-2 text-sm">
        <span className="min-w-0 flex-1 truncate px-2" title={user.username}>{user.name}</span>
        <Button variant="plain" aria-label={light ? 'Pakai tema gelap' : 'Pakai tema terang'} onClick={toggleTheme}>
          <Icon name={light ? 'moon' : 'sun'} />
        </Button>
        <Button variant="plain" onClick={onLogout}>Keluar</Button>
      </div>
    </div>
  )

  return (
    <div className="flex h-dvh flex-col lg:grid lg:grid-cols-[18rem_1fr]">
      <aside className="hidden min-h-0 border-r border-line bg-panel lg:block">{panel}</aside>
      <header className="flex items-center justify-between border-b border-line bg-panel px-3 py-2 lg:hidden">
        <a href="#/" className="flex items-center gap-2 font-extrabold tracking-wide">{brand}</a>
        <Button variant="quiet" aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="menu" />Menu</Button>
      </header>
      {open && (
        <Modal title="Menu" onClose={() => setOpen(false)} className="m-0 h-dvh max-h-dvh w-[min(20rem,88vw)] rounded-none">
          {panel}
        </Modal>
      )}
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  )
}

/** Halaman biasa dengan judul. */
export function PageBody({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-4xl gap-4 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{title}</h1>
        {action}
      </div>
      {children}
    </div>
  )
}
