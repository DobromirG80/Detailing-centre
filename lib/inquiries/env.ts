import 'server-only'
import { z } from 'zod'
import { studio } from '../../config/site'

const urlOrigin = z.url({ protocol: /^https$/ }).refine((value) => {
  const url = new URL(value)
  return value === url.origin && !url.username && !url.password
})

const settings = z.object({
  INQUIRY_ORIGIN: urlOrigin,
  INQUIRY_APPS_SCRIPT_URL: z.string().regex(/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/),
  INQUIRY_APPS_SCRIPT_SECRET: z.string().regex(/^[a-f0-9]{64}$/),
  INQUIRY_TURNSTILE_SITE_KEY: z.string().regex(/^0x[A-Za-z0-9_-]{12,100}$/),
  INQUIRY_TURNSTILE_SECRET: z.string().regex(/^0x[A-Za-z0-9_-]{12,150}$/),
  INQUIRY_RATE_LIMIT_ID: z.string().regex(/^[a-z0-9_-]{1,80}$/i),
})

export interface ProductionSettings {
  origin: string
  appsScriptUrl: string
  appsScriptSecret: string
  turnstileSiteKey: string
  turnstileSecret: string
  rateLimitId: string
}

export type Deployment =
  | { mode: 'demo' | 'unavailable' }
  | { mode: 'production'; settings: ProductionSettings }

export function getInquiryDeployment(env = process.env, site = studio): Deployment {
  if (site.mode === 'demo') return { mode: 'demo' }
  if (env.INQUIRY_MODE !== 'production' || env.VERCEL !== '1' || env.VERCEL_ENV !== 'production'
    || env.NODE_ENV !== 'production' || !site.contact.phone || !hasProductionPolicy(site.privacy.production)) {
    return { mode: 'unavailable' }
  }

  const parsed = settings.safeParse(env)
  if (!parsed.success) return { mode: 'unavailable' }
  const input = parsed.data
  return { mode: 'production', settings: {
    origin: input.INQUIRY_ORIGIN,
    appsScriptUrl: input.INQUIRY_APPS_SCRIPT_URL,
    appsScriptSecret: input.INQUIRY_APPS_SCRIPT_SECRET,
    turnstileSiteKey: input.INQUIRY_TURNSTILE_SITE_KEY,
    turnstileSecret: input.INQUIRY_TURNSTILE_SECRET,
    rateLimitId: input.INQUIRY_RATE_LIMIT_ID,
  } }
}

function hasProductionPolicy(policy: typeof studio.privacy.production) {
  return Boolean(policy?.controller.trim() && z.email().safeParse(policy.contactEmail).success
    && policy.purpose.trim() && policy.legalBasis.trim() && policy.retention.trim()
    && policy.recipients.trim() && policy.rights.trim())
}
