import 'server-only'
import { z } from 'zod'
import type { ProductionSettings } from './env'
import type { Lead } from './submit'

const providerResponse = z.object({ id: z.uuid() })
const timeoutMs = 2500
const idempotencyWindowMs = 24 * 60 * 60 * 1000

export function resendNotification(settings: ProductionSettings, studioName: string, fetcher: typeof fetch = fetch) {
  return async (lead: Lead, signal: AbortSignal): Promise<string | undefined> => {
    const body = JSON.stringify({
      from: settings.emailFrom,
      to: [settings.emailTo],
      subject: `Ново запитване за детайлинг · ${lead.id}`,
      text: [
        `Ново запитване до ${studioName}`,
        '',
        `Номер на запитване: ${lead.id}`,
        `Дата и час (Europe/Sofia): ${lead.localTime}`,
        `Име: ${lead.name}`,
        `Телефон: ${lead.phone}`,
        `Категория: ${lead.category}`,
        `Услуга или пакет: ${lead.serviceName}`,
        ...(lead.vehicleLabel ? [`Размер на автомобила: ${lead.vehicleLabel}`] : []),
        `Примерна цена: ${lead.quote}`,
        '',
        'Запитването е записано в таблицата на студиото. Не представлява потвърдена резервация.',
      ].join('\n'),
    })

    for (let attempt = 0; attempt < 2; attempt++) {
      if (signal.aborted || Date.now() - Date.parse(lead.savedAt) >= idempotencyWindowMs) return
      try {
        const response = await fetcher('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${settings.resendKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': `inquiry/${lead.id}`,
          },
          body,
          signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
          redirect: 'error',
        })
        if (response.ok) return providerResponse.parse(await response.json()).id
        if (response.status !== 429 && response.status < 500) return
      } catch {
        // A timeout or unreadable success may already correspond to an accepted email.
      }
    }
  }
}
