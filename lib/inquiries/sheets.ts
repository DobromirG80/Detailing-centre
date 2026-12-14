import 'server-only'
import { z } from 'zod'
import type { ProductionSettings } from './env'
import type { InquirySheets, Lead } from './submit'

export const leadHeaders = [
  'ID на запитването', 'Дата и час', 'Име и фамилия', 'Телефонен номер',
  'Категория', 'Избрана услуга или пакет', 'Размер на автомобила', 'Примерна начална цена',
  'Статус', 'Бележки', 'Имейл статус', 'Имейл ID', 'UTC запис',
  'Услуга ID', 'Размер ID', 'Текст за цената',
] as const

export const leadStatuses = ['Ново', 'Свързан', 'Потвърдено', 'Отказано'] as const
const review = 'За проверка'
const providerAccepted = 'Приет от доставчика'
const timeoutMs = 3000

const valuesResponse = z.object({ range: z.string(), values: z.array(z.array(z.unknown())).optional() })
const sheetResponse = z.object({ sheets: z.tuple([z.object({
  properties: z.object({ sheetId: z.int().nonnegative(), title: z.string() }),
})]) })
const appendResponse = z.object({ replies: z.tuple([z.object({})]) })
const originalRow = z.tuple([
  z.string(), z.string(), z.string(), z.string(), z.string(), z.string(), z.string(), z.string(),
  z.unknown(), z.unknown(), z.string(), z.unknown(), z.iso.datetime(), z.string(),
  z.enum(['small', 'medium', 'large', '']), z.string(),
])

function leadRow(lead: Lead) {
  return [
    lead.id, lead.localTime, lead.name, lead.phone, lead.category, lead.serviceName,
    lead.vehicleLabel, lead.priced ? lead.quote : '', leadStatuses[0], '', review, '',
    lead.savedAt, lead.serviceId, lead.vehicleSize ?? '', lead.quote,
  ]
}

export function googleSheets(
  settings: ProductionSettings,
  fetcher: typeof fetch,
  getAccessToken: (signal: AbortSignal) => Promise<string | null | undefined>,
): InquirySheets {
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${settings.spreadsheetId}`
  const tab = `'${settings.sheetTab.replaceAll("'", "''")}'`
  const url = (range: string, suffix = '') => base + '/values/' + encodeURIComponent(`${tab}!${range}`) + suffix
  const headers = async (signal: AbortSignal) => {
    signal.throwIfAborted()
    const token = await getAccessToken(signal)
    signal.throwIfAborted()
    if (!token) throw new Error('Sheets authentication unavailable')
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  }
  const ioSignal = (signal: AbortSignal) => AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])

  async function load(range: string, signal: AbortSignal) {
    const response = await fetcher(url(range, '?valueRenderOption=UNFORMATTED_VALUE'), {
      headers: await headers(signal), signal: ioSignal(signal), cache: 'no-store', redirect: 'error',
    })
    if (!response.ok) throw new Error('Sheets read unavailable')
    return valuesResponse.parse(await response.json()).values ?? []
  }

  async function findRow(id: string, signal: AbortSignal) {
    const ids = await load('A2:B', signal)
    const alignedIndex = ids.findIndex(([value]) => value === id)
    // Recognize rows shifted by the old table-detecting append without rewriting them.
    const shifted = alignedIndex < 0
    const index = shifted ? ids.findIndex(([a, b]) => (a === '' || a === undefined) && b === id) : alignedIndex
    if (index < 0) return
    const rowIndex = index + 2
    const [cells] = await load(shifted ? `B${rowIndex}:Q${rowIndex}` : `A${rowIndex}:P${rowIndex}`, signal)
    const row = originalRow.parse(cells)
    const [rowId, localTime, name, phone, category, serviceName, vehicleLabel, priceCell, , , notification, , savedAt, serviceId, vehicleSize, quote] = row
    if (rowId !== id) throw new Error('Sheets row moved during lookup')
    const lead: Lead = {
      id: rowId, savedAt, localTime, name, phone, category, serviceId, serviceName,
      vehicleSize: vehicleSize || undefined, vehicleLabel, quote, priced: Boolean(priceCell),
    }
    return { lead, notification, rowIndex, shifted }
  }

  return {
    async find(id, signal) { return (await findRow(id, signal))?.lead },
    async append(lead, signal) {
      let authorization
      let sheetId: number
      try {
        authorization = await headers(signal)
        const query = new URLSearchParams({ ranges: `${tab}!A1`, fields: 'sheets(properties(sheetId,title))' })
        const response = await fetcher(`${base}?${query}`, {
          headers: authorization, signal: ioSignal(signal), cache: 'no-store', redirect: 'error',
        })
        if (!response.ok) return 'rejected'
        const { properties } = sheetResponse.parse(await response.json()).sheets[0]
        if (properties.title !== settings.sheetTab) return 'rejected'
        sheetId = properties.sheetId
      } catch {
        return 'rejected'
      }
      try {
        // Append by worksheet ID and write values only, so preformatted rows keep their style and validation.
        const response = await fetcher(`${base}:batchUpdate`, {
          method: 'POST', headers: authorization, signal: ioSignal(signal), redirect: 'error',
          body: JSON.stringify({ requests: [{ appendCells: {
            sheetId,
            rows: [{ values: leadRow(lead).map((value) => ({ userEnteredValue: { stringValue: value } })) }],
            fields: 'userEnteredValue',
          } }] }),
        })
        if ([400, 401, 403, 404, 429].includes(response.status)) return 'rejected'
        if (!response.ok) return 'unknown'
        return appendResponse.safeParse(await response.json()).success ? 'saved' : 'unknown'
      } catch {
        return 'unknown'
      }
    },
    async markNotified(lead, providerId, signal) {
      const verified = await findRow(lead.id, signal)
      if (!verified || verified.shifted || verified.lead.savedAt !== lead.savedAt || verified.notification !== review) return

      const { rowIndex } = verified
      const response = await fetcher(url(`K${rowIndex}:L${rowIndex}`, '?valueInputOption=RAW'), {
        method: 'PUT', headers: await headers(signal), signal: ioSignal(signal), redirect: 'error',
        body: JSON.stringify({ values: [[providerAccepted, providerId]] }),
      })
      if (!response.ok) throw new Error('Sheets status update unavailable')
    },
  }
}
