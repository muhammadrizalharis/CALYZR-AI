/** Alur lengkap lewat peramban sungguhan, terhadap container yang sedang berjalan. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { ADDRESS, ADMIN, ADMIN_PASSWORD, ask, closeBrowser, newChat, openMenu, openPage, PASSWORD, register, signIn } from './bantu.ts'

after(closeBrowser)

const LONG_TEXT = Array.from({ length: 40 }, (_, i) => `Kalimat nomor ${i} membahas jadwal rapat dan anggaran panitia tahun ini.`).join(' ')

test('bertanya, lalu mengelola percakapannya', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-tanya')
  assert.equal(await page.getByRole('link', { name: 'Admin' }).count(), 0)
  assert.match(await ask(page, 'Hitung (12 + 8) × 3'), /= 60/)
  assert.match(page.url(), /#\/chat\/\d+$/)

  await page.getByRole('button', { name: 'Ganti nama' }).click()
  await page.getByLabel('Judul percakapan').fill('Hitungan panitia')
  await page.getByRole('button', { name: 'Simpan nama' }).click()
  await page.getByRole('heading', { name: 'Hitungan panitia' }).waitFor()
  await page.getByRole('button', { name: 'Sematkan' }).click()
  await page.getByRole('button', { name: 'Lepas' }).waitFor()

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Unduh' }).click()])
  assert.match(download.suggestedFilename(), /^percakapan-\d+\.md$/)
  assert.match(readFileSync(await download.path(), 'utf8'), /^# Hitungan panitia\n[^]*\*\*60\*\*/)

  await newChat(page)
  await ask(page, 'Ubah 5 mil ke km')
  const list = page.getByRole('navigation', { name: 'Percakapan' }).getByRole('link')
  assert.match(await list.first().innerText(), /Hitungan panitia/)
  await page.getByLabel('Cari percakapan').fill('8,04672')
  await page.waitForFunction(() => document.querySelectorAll('nav[aria-label="Percakapan"] a').length === 1)
  assert.equal(await list.innerText(), 'Ubah 5 mil ke km')

  await page.getByRole('button', { name: 'Buang' }).click()
  await openMenu(page, 'Sampah')
  await page.getByRole('button', { name: 'Pulihkan' }).click()
  await page.getByText('Sampah kosong.').waitFor()
  await list.first().click()
  await page.getByRole('article', { name: 'Jawaban' }).waitFor()
})

test('Stop menghentikan jawaban, dan jawaban tetap berjalan saat pindah halaman', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-stop')
  await page.getByLabel('Pertanyaan', { exact: true }).fill(`Ringkas: ${LONG_TEXT}`)
  await page.getByRole('button', { name: 'Kirim' }).click()
  await page.getByRole('article', { name: 'Jawaban' }).getByRole('listitem').first().waitFor()
  await page.getByRole('button', { name: 'Stop' }).click()
  await page.getByText('Dihentikan', { exact: true }).waitFor()
  const stopped = await page.getByRole('article', { name: 'Jawaban' }).innerText()
  assert.doesNotMatch(stopped, /dari 40 kalimat/)
  await page.reload()
  assert.equal(await page.getByRole('article', { name: 'Jawaban' }).innerText(), stopped)

  await page.getByLabel('Pertanyaan', { exact: true }).fill('Hitung 6 × 7')
  await page.keyboard.press('Enter')
  await page.getByRole('article', { name: 'Pesan Anda' }).nth(1).waitFor()
  await openMenu(page, 'Bantuan')
  await page.getByRole('heading', { name: 'Bantuan' }).waitFor()
  await page.goBack()
  await page.getByText('Dikerjakan oleh Kalkulator.').waitFor()
})

test('jawaban menyebut catatan yang menjadi sumbernya', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-catatan')
  await openMenu(page, 'Catatan')
  await page.getByRole('link', { name: 'Catatan baru' }).click()
  await page.getByLabel('Judul').fill('Jadwal <b>rapat</b>')
  await page.getByLabel('Isi').fill('Rapat bulanan diadakan Senin pertama. <img src=x onerror=alert(1)>')
  await page.getByRole('button', { name: 'Simpan' }).click()
  await page.getByRole('heading', { name: 'Ubah catatan' }).waitFor()

  await page.getByRole('link', { name: 'Semua catatan' }).click()
  await page.getByLabel('Kata atau pertanyaan').fill('kapan rapat?')
  await page.getByRole('button', { name: 'Cari', exact: true }).click()
  await page.getByRole('list', { name: 'Hasil pencarian' }).getByRole('link', { name: 'Jadwal <b>rapat</b>' }).waitFor()

  await newChat(page)
  assert.match(await ask(page, 'Kapan rapat bulanan diadakan?'), /Senin pertama\. \[1\]/)
  await page.getByRole('link', { name: '[1] Jadwal <b>rapat</b>' }).click()
  assert.match(await page.getByLabel('Isi').inputValue(), /Senin pertama/)
})

test('admin mengatur jatah dan menonaktifkan akun', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-jatah')
  await page.getByRole('button', { name: 'Keluar' }).click()
  await signIn(page, ADMIN, ADMIN_PASSWORD)
  await openMenu(page, 'Admin')
  const row = page.getByRole('listitem').filter({ has: page.getByLabel('Jatah uji-jatah') })
  await row.getByLabel('Jatah uji-jatah').fill('1')
  await row.getByRole('button', { name: 'Atur' }).click()
  await row.getByText('0 dari 1 terpakai').waitFor()

  const other = await openPage(t)
  await signIn(other, 'uji-jatah', PASSWORD)
  await ask(other, '1 + 1')
  await other.getByLabel('Pertanyaan', { exact: true }).fill('2 + 2')
  await other.keyboard.press('Enter')
  await other.getByRole('alert').filter({ hasText: 'kredit Anda hari ini tidak cukup' }).waitFor()
  assert.equal(await other.getByLabel('Pertanyaan', { exact: true }).inputValue(), '2 + 2')

  const account = page.getByRole('listitem').filter({ has: page.getByLabel('Peran uji-jatah') })
  await account.getByRole('button', { name: 'Nonaktifkan' }).click()
  await account.getByRole('button', { name: 'Aktifkan', exact: true }).waitFor()
  await other.reload()
  await signIn(other, 'uji-jatah', PASSWORD)
  await other.getByRole('alert').filter({ hasText: 'salah' }).waitFor()

  await openMenu(page, 'Laporan')
  await page.getByRole('checkbox', { name: 'Semua orang' }).check()
  await page.getByRole('cell', { name: 'uji-jatah' }).waitFor()
})

test('ganti kata sandi, tema, lalu hapus akun', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-akun')
  const theme = () => page.evaluate(() => document.documentElement.dataset.tema)
  const before = await theme()
  await page.getByRole('button', { name: /Pakai tema/ }).click()
  await page.reload()
  assert.notEqual(await theme(), before)

  await openMenu(page, 'Akun')
  await page.getByLabel('Kata sandi sekarang').fill(PASSWORD)
  await page.getByLabel('Kata sandi baru').fill('sandi-baru-uji')
  await page.getByRole('button', { name: 'Ganti kata sandi' }).click()
  await page.getByRole('status').filter({ hasText: 'Kata sandi diganti' }).waitFor()

  await page.getByLabel('Kata sandi untuk menghapus').fill('sandi-baru-uji')
  await page.getByRole('button', { name: 'Hapus akun' }).click()
  await page.getByRole('button', { name: 'Hapus selamanya' }).click()
  await page.getByRole('heading', { name: 'Masuk' }).waitFor()
  await signIn(page, 'uji-akun', 'sandi-baru-uji')
  await page.getByRole('alert').waitFor()
})

test('bisa dipakai dengan papan ketik saja', async (t) => {
  const page = await openPage(t, 390, 800)
  await register(page, 'uji-ketik')
  await page.getByRole('button', { name: 'Menu' }).focus()
  await page.keyboard.press('Enter')
  const drawer = page.getByRole('dialog', { name: 'Menu' })
  await drawer.waitFor()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    assert.ok(await drawer.evaluate((element) => element.contains(document.activeElement) || document.activeElement === document.body))
  }
  await page.keyboard.press('Escape')
  await drawer.waitFor({ state: 'detached' })
  assert.match(await ask(page, '9 × 9'), /81/)
})

for (const width of [360, 768, 1280]) {
  test(`tidak ada yang keluar layar pada lebar ${width}`, async (t) => {
    const page = await openPage(t, width)
    await signIn(page, ADMIN, ADMIN_PASSWORD)
    await ask(page, `Statistik: ${'katayangsangatpanjangsekali'.repeat(8)} ${LONG_TEXT}`)
    const check = async (name: string) => {
      await page.waitForTimeout(300)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
      const main = await page.evaluate(() => [...document.querySelectorAll('main, main > div')].every((element) => element.scrollWidth <= element.clientWidth))
      assert.ok(main, `isi ${name}`)
    }
    await check('Percakapan')
    for (const name of ['Catatan', 'Laporan', 'Sampah', 'Akun', 'Bantuan', 'Admin']) {
      await openMenu(page, name)
      await check(name)
      const unlabeled = await page.evaluate(() => [...document.querySelectorAll<HTMLInputElement>('input, select, textarea')]
        .filter((field) => !field.labels?.length && !field.ariaLabel).length)
      assert.equal(unlabeled, 0, `isian tanpa label di ${name}`)
    }
  })
}

test('contoh Python: bertanya dan mengimpor catatan', (t) => {
  const python = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync('python3', ['-B', ...args], {
      env: { ...process.env, ALAMAT: ADDRESS }, input: `${ADMIN_PASSWORD}\n`, encoding: 'utf8',
    })
    assert.equal(status, 0, stderr)
    return stdout
  }
  const folder = mkdtempSync(join(tmpdir(), 'calyzr-uji-'))
  t.after(() => rmSync(folder, { recursive: true }))
  writeFileSync(join(folder, 'Jadwal piket.md'), 'Piket hari Rabu dipegang Dewi.')
  writeFileSync(join(folder, 'Panjang.txt'), 'Kalimat pengisi tanpa arti. '.repeat(1500))
  assert.match(python('contoh/impor_catatan.py', ADMIN, folder), /Jadwal piket\.md: 1 catatan\n.*Panjang\.txt: 3 catatan/)
  assert.match(python('contoh/klien.py', ADMIN, 'Siapa yang memegang piket hari Rabu?'), /dipegang Dewi\. \[1\]/)
})
