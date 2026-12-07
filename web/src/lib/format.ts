const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })
const money = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export const formatNumber = (value: number) => number.format(value)
export const formatMoney = (value: number) => money.format(value)
export const formatDateTime = (value: string) => dateTime.format(new Date(value))

/** Splits "TransferIn" into "Transfer In". */
export const splitWords = (value: string) => value.replace(/([a-z])([A-Z])/g, '$1 $2')
