import 'server-only'
import { z } from 'zod'
import { inquiryCopy } from '../../config/site'
import { contactLimits, normalizeContact, normalizeInquiryEmail } from './contact'
import { inquiryMessages, type InquiryCode, type InquiryResult } from './contract'
import { createLead, resolveSelection, type StoreInquiry } from './submit'

const maxBodyBytes = 4096
const inputSchema = z.strictObject({
  id: z.uuidv4(),
  name: z.string().max(contactLimits.name),
  phone: z.string().max(contactLimits.phone),
  email: z.string().max(contactLimits.email).optional(),
  serviceId: z.string().min(1).max(80),
  vehicleSize: z.enum(['small', 'medium', 'large']).optional(),
  token: z.string().max(2048).optional(),
  website: z.string().max(100).optional(),
  privacyAcknowledged: z.boolean().optional(),
})

const statusByCode: Record<InquiryCode, number> = {
  accepted: 200, pending: 202, invalid: 400, malformed: 400, too_large: 413,
  unsupported: 415, forbidden: 403, challenge: 403, conflict: 409,
  rate_limited: 429, unavailable: 503, disabled: 404,
}

export function inquiryResponse(code: InquiryCode, extra?: Pick<InquiryResult, 'id' | 'errors'>, status = statusByCode[code]) {
  return Response.json({ code, message: inquiryMessages[code], ...extra }, {
    status,
    headers: { 'Cache-Control': 'no-store', ...(code === 'rate_limited' ? { 'Retry-After': '60' } : {}) },
  })
}

async function readBody(request: Request, signal: AbortSignal) {
  const claimed = request.headers.get('content-length')
  if (claimed !== null) {
    if (!/^\d+$/.test(claimed)) return { code: 'malformed' } as const
    if (Number(claimed) > maxBodyBytes) return { code: 'too_large' } as const
  }
  if (!request.body) return { code: 'malformed' } as const

  const reader = request.body.getReader()
  const cancel = () => { void reader.cancel().catch(() => undefined) }
  signal.addEventListener('abort', cancel, { once: true })
  const buffer = new Uint8Array(maxBodyBytes)
  let length = 0
  try {
    signal.throwIfAborted()
    while (true) {
      const { done, value } = await reader.read()
      signal.throwIfAborted()
      if (done) break
      if (length + value.length > maxBodyBytes) {
        cancel()
        return { code: 'too_large' } as const
      }
      buffer.set(value, length)
      length += value.length
    }
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)))
    return { value }
  } catch {
    return { code: 'malformed' } as const
  } finally {
    signal.removeEventListener('abort', cancel)
    reader.releaseLock()
  }
}

export interface InquiryHandlerDependencies {
  store: StoreInquiry
  limit: (request: Request) => Promise<'allow' | 'rate_limited' | 'unavailable'>
  verify: (token: string, signal: AbortSignal) => Promise<'allow' | 'challenge' | 'unavailable'>
}

export function createInquiryHandler(origin: string, providers: InquiryHandlerDependencies) {
  return async (request: Request) => {
    const source = request.headers.get('sec-fetch-site')
    if (request.headers.get('origin') !== origin || (source !== null && source !== 'same-origin')) {
      return inquiryResponse('forbidden')
    }
    if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json'
      || (request.headers.has('content-encoding') && request.headers.get('content-encoding') !== 'identity')) {
      return inquiryResponse('unsupported')
    }

    const query = new URL(request.url).search
    if (query !== '' && query !== '?receipt=1') return inquiryResponse('malformed')
    const operation = query ? 'receipt' : 'submit'
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(19000)])
    const body = await readBody(request, AbortSignal.any([signal, AbortSignal.timeout(2000)]))
    if (body.code) return inquiryResponse(body.code)
    const parsed = inputSchema.safeParse(body.value)
    if (!parsed.success) return inquiryResponse('invalid')
    const { id, serviceId, vehicleSize, token, website } = parsed.data
    if (website) return inquiryResponse('forbidden')
    if (operation === 'submit' && parsed.data.privacyAcknowledged !== true) {
      return inquiryResponse('invalid', { errors: { privacyAcknowledged: inquiryCopy.privacyAcknowledgmentError } })
    }

    const { name, phone, errors } = normalizeContact(parsed.data.name, parsed.data.phone)
    const selection = operation === 'submit' ? resolveSelection(serviceId, vehicleSize) : undefined
    const email = parsed.data.email === undefined ? undefined : normalizeInquiryEmail(parsed.data.email)
    const emailInvalid = (operation === 'submit' || parsed.data.email !== undefined) && !email
    if (errors.name || errors.phone || emailInvalid || (operation === 'submit' && !selection)) {
      return inquiryResponse('invalid', { errors: {
        ...errors,
        ...(emailInvalid ? { email: inquiryCopy.emailError } : {}),
        ...(!selection && operation === 'submit' ? { selection: 'Избери налична услуга и подходящ размер.' } : {}),
      } })
    }

    if (!token?.trim()) return inquiryResponse('challenge')
    const limited = await providers.limit(request)
    if (limited !== 'allow') return inquiryResponse(limited)
    const verified = await providers.verify(token, signal)
    if (verified !== 'allow') return inquiryResponse(verified)
    const inquiry = { id: id.toLowerCase(), name, phone, ...(email ? { email } : {}), serviceId, vehicleSize }
    const result = await providers.store(selection && email
      ? { operation: 'submit', inquiry: createLead({ ...inquiry, email }, selection) }
      : { operation: 'receipt', inquiry }, signal)

    if (result === 'created') return inquiryResponse('accepted', { id }, 201)
    if (result === 'accepted' || result === 'pending') return inquiryResponse(result, { id })
    return inquiryResponse(result)
  }
}
