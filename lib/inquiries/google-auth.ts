import 'server-only'
import { addAbortListener } from 'node:events'
import { getVercelOidcToken } from '@vercel/oidc'
import { IdentityPoolClient, type IdentityPoolClientOptions } from 'google-auth-library'
import { StsCredentials } from 'google-auth-library/build/src/auth/stscredentials.js'
import type { ProductionSettings } from './env'

const credentialTimeoutMs = 5000
const googleTimeoutMs = 3000
const stsEndpoint = 'https://sts.googleapis.com/v1/token'

class SheetsIdentityPoolClient extends IdentityPoolClient {
  constructor(options: IdentityPoolClientOptions) {
    super(options)
    // The library creates a separate STS transporter by default. Share this
    // request's transport so STS and IAM both honor the deadline and retry limit.
    this.stsCredential = new StsCredentials({
      tokenExchangeEndpoint: stsEndpoint,
      transporter: this.transporter,
    })
  }
}

// Each inquiry request owns its access token and deadline.
export function createSheetsAccessToken(
  settings: ProductionSettings,
  getOidcToken: (options: { audience: string }) => Promise<string> = getVercelOidcToken,
  fetcher: typeof fetch = fetch,
) {
  const { googleProjectNumber, googlePoolId, googleProviderId, googleEmail } = settings
  const provider = `//iam.googleapis.com/projects/${googleProjectNumber}/locations/global/workloadIdentityPools/${googlePoolId}/providers/${googleProviderId}`
  let accessToken: Promise<string> | undefined

  async function exchange(requestSignal: AbortSignal) {
    const signal = AbortSignal.any([requestSignal, AbortSignal.timeout(credentialTimeoutMs)])
    signal.throwIfAborted()

    const client = new SheetsIdentityPoolClient({
      audience: provider,
      subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
      token_url: stsEndpoint,
      service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(googleEmail)}:generateAccessToken`,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
      transporterOptions: { fetchImplementation: fetcher, signal, timeout: googleTimeoutMs, retryConfig: { retry: 0 }, redirect: 'error' },
      subject_token_supplier: {
        async getSubjectToken() {
          const token = await getOidcToken({ audience: `https:${provider}` })
          signal.throwIfAborted()
          if (!token?.trim()) throw new Error('Vercel OIDC credential unavailable')
          return token
        },
      },
    })

    // The Vercel SDK has no abort option. Stop waiting at the deadline and
    // prevent a late OIDC response from starting the Google exchange.
    const aborted = Promise.withResolvers<never>()
    const abortSubscription = addAbortListener(signal, () => aborted.reject(signal.reason))
    try {
      const { token } = await Promise.race([client.getAccessToken(), aborted.promise])
      signal.throwIfAborted()
      if (!token?.trim()) throw new Error('Google Sheets credential unavailable')
      return token
    } finally {
      abortSubscription[Symbol.dispose]()
    }
  }

  return (signal: AbortSignal) => {
    signal.throwIfAborted()
    return accessToken ??= exchange(signal)
  }
}
