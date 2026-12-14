import { studio } from '@/config/site'
import { resendNotification } from '@/lib/inquiries/email'
import { getInquiryDeployment } from '@/lib/inquiries/env'
import { createSheetsAccessToken } from '@/lib/inquiries/google-auth'
import { createInquiryHandler, inquiryResponse } from '@/lib/inquiries/handler'
import { vercelRateLimit, verifyTurnstile } from '@/lib/inquiries/protection'
import { googleSheets } from '@/lib/inquiries/sheets'

export const runtime = 'nodejs'
export const maxDuration = 25

export async function POST(request: Request) {
  const deployment = getInquiryDeployment()
  if (deployment.mode === 'demo') return inquiryResponse('disabled')
  if (deployment.mode !== 'production') return inquiryResponse('unavailable')
  const { settings } = deployment
  const getSheetsToken = createSheetsAccessToken(settings)

  return createInquiryHandler(settings.origin, {
    sheets: googleSheets(settings, fetch, async (signal) => {
      if (!request.headers.get('x-vercel-oidc-token')) return null
      return getSheetsToken(signal)
    }),
    notify: resendNotification(settings, studio.name),
    limit: vercelRateLimit(settings),
    verify: verifyTurnstile(settings),
    log: (event) => console.error('[inquiry]', event),
  })(request)
}
