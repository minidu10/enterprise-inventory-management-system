const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })
const money = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 })
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const shortDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
const longDate = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

export const formatNumber = (value: number) => number.format(value)
export const formatMoney = (value: number) => money.format(value)
export const formatCompact = (value: number) => compact.format(value)
export const formatDateTime = (value: string) => dateTime.format(new Date(value))
/** "Dec 7" for a yyyy-MM-dd date (treated as UTC so it never shifts a day). */
export const formatShortDay = (isoDate: string) => shortDay.format(new Date(`${isoDate}T00:00:00Z`))
export const formatLongDate = (date: Date) => longDate.format(date)

/** "5 minutes ago", "yesterday", ... */
export function formatRelative(value: string) {
  const seconds = (new Date(value).getTime() - Date.now()) / 1000
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ]
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit)
  }
  return 'just now'
}

/** Splits "TransferIn" into "Transfer In". */
export const splitWords = (value: string) => value.replace(/([a-z])([A-Z])/g, '$1 $2')

export function greeting(date = new Date()) {
  const h = date.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

/** "Morgan Lee" -> "ML" */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')

const movementVerbs: Record<string, string> = {
  Receipt: 'Received',
  Issue: 'Issued',
  Adjustment: 'Adjusted',
  TransferIn: 'Transferred in',
  TransferOut: 'Transferred out',
}
export const movementVerb = (type: string) => movementVerbs[type] ?? type
