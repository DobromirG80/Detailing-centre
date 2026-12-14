import 'server-only'
import { z } from 'zod'
import { turnstileAction } from './contact'
import type { ProductionSettings } from './env'

type ChallengeResult = 'allow' | 'challenge' | 'unavailable'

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
