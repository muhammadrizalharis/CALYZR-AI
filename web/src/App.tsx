import { useEffect, useState } from 'react'
import type { User } from '../../shared/base.ts'
import { Account } from './base/Account.tsx'
import { ApiError, baseApi } from './base/api.ts'
import { useRoute } from './base/hooks.ts'
import { Login } from './base/Login.tsx'
import { PageBody, Shell, type Page } from './base/Shell.tsx'
import { Notice } from './base/ui.tsx'
import { ChatList } from './chat/ChatList.tsx'
import { ChatPage } from './chat/ChatPage.tsx'
import { TrashPage } from './chat/TrashPage.tsx'
import { NotesPage } from './knowledge/NotesPage.tsx'
import { Admin } from './pages/Admin.tsx'
import { Help } from './pages/Help.tsx'
import { Reports } from './pages/Reports.tsx'

const PAGES: Page[] = [
  { route: 'catatan', label: 'Catatan' },
  { route: 'laporan', label: 'Laporan' },
  { route: 'sampah', label: 'Sampah' },
  { route: 'akun', label: 'Akun' },
  { route: 'bantuan', label: 'Bantuan' },
  { route: 'admin', label: 'Admin', adminOnly: true },
]

const BRAND = (
  <>
    <img src="/logo.png" alt="" className="size-8 rounded-lg" />
    <span>CALYZR<span className="text-brand">.AI</span></span>
  </>
)

export default function App() {
  const [route = '', item] = useRoute()
  // undefined: masih diperiksa; null: belum masuk
  const [user, setUser] = useState<User | null>()
  const [error, setError] = useState('')
  const [changes, setChanges] = useState(0)

  useEffect(() => {
    baseApi.me().then(setUser, (reason: ApiError) => (reason.status === 401 ? setUser(null) : setError(reason.message)))
  }, [])

  /** Muat ulang halamannya, supaya tidak ada data orang sebelumnya yang tertinggal di memori. */
  function leave() {
    location.hash = '/'
    location.reload()
  }

  if (error) return <Notice>{error}</Notice>
  if (user === undefined) return null
  if (user === null) return <Login brand={BRAND} tagline="Ruang kerja AI di komputer Anda sendiri." onSignedIn={setUser} />

  const onChanged = () => setChanges((count) => count + 1)
  const chatId = route === 'chat' && Number(item) > 0 ? Number(item) : null

  function page(user: User) {
    switch (route) {
      case '': return <ChatPage key="baru" id={null} onChanged={onChanged} />
      case 'chat': if (chatId) return <ChatPage key={chatId} id={chatId} onChanged={onChanged} />; break
      case 'sampah': return <TrashPage onChanged={onChanged} />
      case 'catatan': return <NotesPage item={item} />
      case 'laporan': return <Reports user={user} />
      case 'akun': return <Account user={user} data="Percakapan, catatan, dan riwayat pemakaian" onRemoved={leave} />
      case 'bantuan': return <Help />
      case 'admin': if (user.role === 'admin') return <Admin me={user} />
    }
    return <PageBody title="Tidak ditemukan"><Notice>Halaman ini tidak ada.</Notice></PageBody>
  }

  return (
    <Shell
      brand={BRAND}
      pages={PAGES}
      user={user}
      route={route}
      sidebar={<ChatList current={chatId} changed={changes} />}
      onLogout={() => void baseApi.logout().catch(() => undefined).then(leave)}
    >
      {page(user)}
    </Shell>
  )
}
