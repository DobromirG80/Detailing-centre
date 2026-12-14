import 'server-only'
import { z } from 'zod'
import { studio } from '../../config/site'

const urlOrigin = z.url({ protocol: /^https$/ }).refine((value) => {
  const url = new URL(value)
  return value === url.origin && !url.username && !url.password
})

const settings = z.object({
  INQUIRY_ORIGIN: urlOrigin,
  INQUIRY_GOOGLE_CLIENT_EMAIL: z.email().endsWith('.gserviceaccount.com'),
  INQUIRY_GOOGLE_PROJECT_NUMBER: z.string().regex(/^[1-9][0-9]{0,19}$/),
  INQUIRY_GOOGLE_WIF_POOL_ID: z.string().regex(/^[a-z0-9-]{4,32}$/),
  INQUIRY_GOOGLE_WIF_PROVIDER_ID: z.string().regex(/^[a-z0-9-]{4,32}$/),
  INQUIRY_SHEET_ID: z.string().regex(/^[A-Za-z0-9_-]{10,100}$/),
  INQUIRY_SHEET_TAB: z.string().trim().min(1).max(100).regex(/^[^\p{Cc}]+$/u),
  INQUIRY_RESEND_KEY: z.string().regex(/^re_[A-Za-z0-9_]{12,}$/),
  INQUIRY_EMAIL_FROM: z.email(),
  INQUIRY_EMAIL_TO: z.email(),
  INQUIRY_TURNSTILE_SITE_KEY: z.string().regex(/^0x[A-Za-z0-9_-]{12,100}$/),
  INQUIRY_TURNSTILE_SECRET: z.string().regex(/^0x[A-Za-z0-9_-]{12,150}$/),
  INQUIRY_RATE_LIMIT_ID: z.string().regex(/^[a-z0-9_-]{1,80}$/i),
})

export interface ProductionSettings {
  origin: string
  googleEmail: string
  googleProjectNumber: string
  googlePoolId: string
  googleProviderId: string
  spreadsheetId: string
  sheetTab: string
  resendKey: string
  emailFrom: string
  emailTo: string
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
    googleEmail: input.INQUIRY_GOOGLE_CLIENT_EMAIL,
    googleProjectNumber: input.INQUIRY_GOOGLE_PROJECT_NUMBER,
    googlePoolId: input.INQUIRY_GOOGLE_WIF_POOL_ID,
    googleProviderId: input.INQUIRY_GOOGLE_WIF_PROVIDER_ID,
    spreadsheetId: input.INQUIRY_SHEET_ID,
    sheetTab: input.INQUIRY_SHEET_TAB,
    resendKey: input.INQUIRY_RESEND_KEY,
    emailFrom: input.INQUIRY_EMAIL_FROM,
    emailTo: input.INQUIRY_EMAIL_TO,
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
