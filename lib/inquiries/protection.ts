import 'server-only'
import { isIP } from 'node:net'
import { checkRateLimit } from '@vercel/firewall'
import { z } from 'zod'
import { turnstileAction } from './contact'
import type { ProductionSettings } from './env'

type RateResult = 'allow' | 'rate_limited' | 'unavailable'
type ChallengeResult = 'allow' | 'challenge' | 'unavailable'

export function vercelRateLimit(settings: ProductionSettings, check = checkRateLimit) {
  return async (request: Request): Promise<RateResult> => {
    const host = request.headers.get('host')
    const ip = request.headers.get('x-real-ip')
    const origin = new URL(settings.origin)
    if (host !== origin.host || !ip || !isIP(ip)) return 'unavailable'

    // The SDK uses Host for the edge subrequest and copies both IP headers.
    // Use Vercel's validated client IP for both and never forward an arbitrary proxy chain.
    const headers = new Headers({ host, 'x-real-ip': ip, 'x-forwarded-for': ip })
    // Scope the session to the verified incoming host. Next's internal Request URL can differ.
    const session = request.headers.get('cookie')?.split(';')
      .map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith('_vercel_jwt='))
    if (session) headers.set('cookie', session)
    try {
      const result = await check(settings.rateLimitId, { headers, timeout: 2000 })
      if (result.error === 'blocked') return 'rate_limited'
      if (result.error || typeof result.rateLimited !== 'boolean') return 'unavailable'
      return result.rateLimited ? 'rate_limited' : 'allow'
    } catch {
      return 'unavailable'
    }
  }
}

const verification = z.object({
  success: z.boolean(),
  hostname: z.string().optional(),
  action: z.string().optional(),
  'error-codes': z.array(z.string()).optional(),
})

export function verifyTurnstile(settings: ProductionSettings, fetcher: typeof fetch = fetch) {
  return async (token: string, signal: AbortSignal): Promise<ChallengeResult> => {
    try {
      const response = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: JSON.stringify({ secret: settings.turnstileSecret, response: token }),
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.any([signal, AbortSignal.timeout(2500)]),
        redirect: 'error',
      })
      if (!response.ok) return 'unavailable'
      const result = verification.parse(await response.json())
      if (result['error-codes']?.some((code) => code === 'internal-error' || code === 'invalid-input-secret' || code === 'missing-input-secret')) {
        return 'unavailable'
      }
      return result.success && result.hostname === new URL(settings.origin).hostname && result.action === turnstileAction
        ? 'allow' : 'challenge'
    } catch {
      return 'unavailable'
    }
  }
}
