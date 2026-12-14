import { appsScriptStore } from '@/lib/inquiries/apps-script'
import { getInquiryDeployment } from '@/lib/inquiries/env'
import { createInquiryHandler, inquiryResponse } from '@/lib/inquiries/handler'
import { vercelRateLimit, verifyTurnstile } from '@/lib/inquiries/protection'

export const runtime = 'nodejs'
export const maxDuration = 25

export async function POST(request: Request) {
  const deployment = getInquiryDeployment()
  if (deployment.mode === 'demo') return inquiryResponse('disabled')
  if (deployment.mode !== 'production') return inquiryResponse('unavailable')
  const { settings } = deployment

  return createInquiryHandler(settings.origin, {
    store: appsScriptStore(settings),
    limit: vercelRateLimit(settings),
    verify: verifyTurnstile(settings),
  })(request)
}
