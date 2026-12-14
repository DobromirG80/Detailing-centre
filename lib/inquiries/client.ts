import { inquiryPath, type InquiryPayload, type InquiryCode } from './contract'

export type InquiryDraft = Omit<InquiryPayload, 'token' | 'website' | 'privacyAcknowledged'> & { email: string }

export async function sendInquiry(draft: InquiryDraft, token: string, website: string, receipt: boolean, fetcher: typeof fetch = fetch): Promise<InquiryCode> {
  try {
    const response = await fetcher(receipt ? `${inquiryPath}?receipt=1` : inquiryPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...draft, token, website, privacyAcknowledged: receipt ? undefined : true }),
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(23000),
    })
    // The WAF can respond with HTML or an empty body before the route runs.
    if (response.status === 429) return 'rate_limited'
    const body = await response.json()
    if ([200, 201].includes(response.status) && body.code === 'accepted' && body.id === draft.id) return 'accepted'
    if (response.status === 409 && body.code === 'conflict') return 'conflict'
    if (response.status === 503 && body.code === 'unavailable') return 'unavailable'
    if (response.status === 403 && (body.code === 'challenge' || body.code === 'forbidden')) return body.code
    if (response.status === 400 && (body.code === 'invalid' || body.code === 'malformed')) return body.code
    if (response.status === 413 && body.code === 'too_large') return 'too_large'
    if (response.status === 415 && body.code === 'unsupported') return 'unsupported'
    if (response.status === 404 && body.code === 'disabled') return 'disabled'
  } catch {
    // Network failures and unrecognized replies cannot confirm whether Sheets wrote the row.
  }
  return 'pending'
}
