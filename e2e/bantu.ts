/** Alat bantu uji alur. ALAMAT, ADMIN, dan SANDI diisi oleh scripts/uji-alur.sh. */
import assert from 'node:assert/strict'
import type { TestContext } from 'node:test'
import { chromium, type Browser, type Page } from 'playwright-core'

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} belum diisi. Jalankan lewat ./scripts/uji-alur.sh`)
  return value
}

export const ADDRESS = required('ALAMAT')
export const ADMIN = required('ADMIN')
export const ADMIN_PASSWORD = required('SANDI')
export const PASSWORD = 'kata-sandi-uji'

let browser: Promise<Browser> | undefined
const launch = () => (browser ??= chromium.launch({ executablePath: process.env.PERAMBAN }))
export const closeBrowser = async () => (await browser)?.close()

/** Buka jendela baru. Pengujian gagal bila ada kesalahan JavaScript atau pelanggaran CSP. */
export async function openPage(t: TestContext, width = 1280, height = 800): Promise<Page> {
  const context = await (await launch()).newContext({ viewport: { width, height }, locale: 'id-ID', permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) problems.push(message.text())
  })
  t.after(async () => {
    await context.close()
    assert.deepEqual(problems, [])
  })
  await page.goto(ADDRESS)
  return page
}

export async function signIn(page: Page, username: string, password: string): Promise<void> {
  await page.getByLabel('Nama pengguna').fill(username)
  await page.getByLabel('Kata sandi').fill(password)
  await page.getByRole('button', { name: 'Masuk', exact: true }).click()
}

export async function register(page: Page, username: string): Promise<void> {
  await page.getByRole('button', { name: 'Belum punya akun' }).click()
  await page.getByLabel('Nama pengguna').fill(username)
  await page.getByLabel('Nama lengkap').fill('Pengguna Uji')
  await page.getByLabel('Kata sandi').fill(PASSWORD)
  await page.getByRole('button', { name: 'Daftar', exact: true }).click()
  await page.getByLabel('Pertanyaan', { exact: true }).waitFor()
}

export async function openMenu(page: Page, name: string): Promise<void> {
  const menu = page.getByRole('button', { name: 'Menu' })
  if (await menu.isVisible()) await menu.click()
  await page.getByRole('navigation', { name: 'Menu utama' }).getByRole('link', { name, exact: true }).click()
}

/** Buka percakapan baru dan tunggu sampai halamannya benar-benar berganti. */
export async function newChat(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Percakapan baru' }).click()
  await page.getByRole('heading', { name: 'Apa yang ingin Anda kerjakan?' }).waitFor()
}

/** Kirim pertanyaan dan tunggu jawabannya selesai. */
export async function ask(page: Page, question: string): Promise<string> {
  await page.getByLabel('Pertanyaan', { exact: true }).fill(question)
  await page.keyboard.press('Enter')
  const answer = page.getByRole('article', { name: 'Jawaban' }).last()
  await answer.getByRole('button', { name: 'Salin' }).last().waitFor()
  return answer.innerText()
}
