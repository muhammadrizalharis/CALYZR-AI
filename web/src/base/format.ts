const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
const dayFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const numberFormat = new Intl.NumberFormat('id-ID')

export const dateTime = (at: number) => dateFormat.format(at)
export const day = (date: string) => dayFormat.format(new Date(date))
export const count = (value: number) => numberFormat.format(value)
