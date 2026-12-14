import 'server-only'
import { createHmac } from 'node:crypto'
import { z } from 'zod'
import type { ProductionSettings } from './env'
import type { StoreInquiry } from './submit'

const outcome = z.object({
  status: z.enum(['created', 'accepted', 'pending', 'conflict', 'unavailable']),
  id: z.uuidv4(),
})
const timeoutMs = 12000

export function appsScriptStore(
  settings: Pick<ProductionSettings, 'appsScriptUrl' | 'appsScriptSecret'>,
  fetcher: typeof fetch = fetch,
): StoreInquiry {
  return async (command, signal) => {
    if (signal.aborted) return 'unavailable'
    const issuedAt = Date.now()
    const payload = JSON.stringify(command)
    const signature = createHmac('sha256', settings.appsScriptSecret)
      .update(`docdetail-inquiry-v1\n${issuedAt}\n${payload}`).digest('hex')
    const ioSignal = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])

    try {
      let response = await fetcher(settings.appsScriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issuedAt, payload, signature }),
        signal: ioSignal,
        cache: 'no-store',
        redirect: 'manual',
      })
      // Google's access gate can reject /exec before doPost runs. This request did not write a row.
      if (response.status === 401 || response.status === 403) {
        console.error('[inquiries] Apps Script Web App access denied by Google')
        return 'unavailable'
      }
      // ContentService serves the result on a one-time URL. The signed POST is sent only to /exec.
      if (response.status === 302 || response.status === 303) {
        const location = new URL(response.headers.get('location') ?? '')
        if (location.origin === 'https://accounts.google.com') {
          console.error('[inquiries] Apps Script Web App requires Google sign-in')
          return 'unavailable'
        }
        if (location.origin !== 'https://script.googleusercontent.com' || location.username || location.password) return 'pending'
        response = await fetcher(location, { method: 'GET', signal: ioSignal, cache: 'no-store', redirect: 'error' })
      }
      if (!response.ok) return 'pending'
      const body: unknown = await response.json()
      if (z.object({ status: z.literal('unauthorized') }).strict().safeParse(body).success) {
        console.error('[inquiries] Apps Script rejected the signed request')
        return 'unavailable'
      }
      const parsed = outcome.safeParse(body)
      if (!parsed.success || parsed.data.id !== command.inquiry.id
        || (command.operation === 'receipt' && parsed.data.status === 'created')) return 'pending'
      return parsed.data.status
    } catch {
      // Apps Script can still finish after a connection closes or a response times out.
      return 'pending'
    }
  }
}
