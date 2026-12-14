import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { studio } from '../config/site'
import { normalizeContact, turnstileAction } from '../lib/inquiries/contact'
import { getInquiryDeployment, type ProductionSettings } from '../lib/inquiries/env'
import { createInquiryHandler, type InquiryHandlerDependencies } from '../lib/inquiries/handler'
import { vercelRateLimit, verifyTurnstile } from '../lib/inquiries/protection'
import type { InquiryCommand, Lead } from '../lib/inquiries/submit'

const origin = 'https://studio.example.test'
const id = 'c0d5df70-aab8-470e-80ec-ec4504a67d16'
const payload = { id, name: '  Примерно  Име  ', phone: '080 (000) 0000', email: 'Customer@EXAMPLE.test', serviceId: 'deep-clean', token: 'test-challenge', privacyAcknowledged: true }
const settings: ProductionSettings = {
  origin, appsScriptUrl: 'https://script.google.com/macros/s/fixture-deployment/exec',
  appsScriptSecret: 'a'.repeat(64),
  turnstileSiteKey: 'fixture-only', turnstileSecret: 'fixture-only', rateLimitId: 'fixture-limit',
}
const signal = new AbortController().signal

function request(input: object | string = payload, { headers, query = '' }: { headers?: HeadersInit; query?: string } = {}) {
  const requestHeaders = new Headers({ origin, 'content-type': 'application/json; charset=utf-8' })
  new Headers(headers).forEach((value, key) => requestHeaders.set(key, value))
  return new Request(origin + '/api/inquiries' + query, {
    method: 'POST', headers: requestHeaders, body: typeof input === 'string' ? input : JSON.stringify(input),
  })
}

function setup() {
  const rows: Lead[] = []
  const commands: InquiryCommand[] = []
  const providers: InquiryHandlerDependencies = {
    store: async (command) => {
      commands.push(command)
      if (command.operation === 'receipt') return 'accepted'
      rows.push(command.inquiry)
      return 'created'
    },
    limit: async () => 'allow',
    verify: async () => 'allow',
  }
  return { handle: createInquiryHandler(origin, providers), providers, rows, commands }
}

async function expectResponse(response: Response, status: number, code: string) {
  assert.equal(response.status, status)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const result = await response.json()
  assert.equal(result.code, code)
  assert.match(result.message, /[А-я]/)
  assert(!JSON.stringify(result).includes('0000000'))
  return result
}

test('confirmed lead uses normalized contacts, authoritative price and Sofia time', async () => {
  const { handle, rows } = setup()
  const response = await expectResponse(await handle(request()), 201, 'accepted')
  assert.equal(response.id, id)
  assert.equal(rows.length, 1)
  const [lead] = rows
  assert.equal(lead.name, 'Примерно Име')
  assert.equal(lead.phone, '0800000000')
  assert.equal(lead.quote, 'от 89 €')
  assert.equal(lead.serviceName, 'Детайлно почистване')
  assert.equal(lead.category, 'Интериор')
  assert.match(lead.savedAt, /^\d{4}-\d{2}-\d{2}T/)
  assert.equal(lead.localTime, new Intl.DateTimeFormat('sv-SE', {
    dateStyle: 'short', timeStyle: 'medium', timeZone: 'Europe/Sofia',
  }).format(new Date(lead.savedAt)))
})

test('all six package prices, individual qualifiers and inspection choices come from the active catalog', async () => {
  const { handle, rows } = setup()
  for (const [serviceId, prices] of [['interior', [89, 109, 129]], ['complete', [169, 199, 239]]] as const) {
    for (const [index, vehicleSize] of ['small', 'medium', 'large'].entries()) {
      await expectResponse(await handle(request({ ...payload, id: randomUUID(), serviceId, vehicleSize })), 201, 'accepted')
      assert.equal(rows.at(-1)?.quote, `от ${prices[index]} €`)
    }
  }
  for (const [serviceId, quote, priced] of [
    ['headlights', 'от 69 € за чифт', true], ['odours', 'След оглед', false],
    ['one-step', 'от 179 €', true], ['multi-step', 'След оглед', false], ['unsure', 'След оглед', false],
  ] as const) {
    await expectResponse(await handle(request({ ...payload, id: randomUUID(), serviceId })), 201, 'accepted')
    assert.equal(rows.at(-1)?.quote, quote)
    assert.equal(rows.at(-1)?.priced, priced)
    assert.equal(rows.at(-1)?.vehicleLabel, '')
  }
})

test('rejects invalid contacts, IDs, extra business values and illegal service/size pairs before providers', async () => {
  const { handle, rows, providers } = setup()
  providers.limit = async () => assert.fail('invalid submissions must not reach rate limiting')
  for (const serviceId of ['correction', 'wax', 'coating', 'film', 'windshield', 'engine', 'scent']) {
    await expectResponse(await handle(request({ ...payload, serviceId })), 400, 'invalid')
  }
  await expectResponse(await handle(request({ ...payload, serviceId: 'correction', vehicleSize: 'small' })), 400, 'invalid')
  for (const input of [
    {}, { name: '' }, { phone: '12' }, { ...payload, id: 'invalid' }, { ...payload, name: 'A'.repeat(101) },
    { ...payload, name: '=2+2' }, { ...payload, name: 'Примерно\nИме' },
    { ...payload, phone: '+0800000000=1' }, { ...payload, phone: '080\t0000000' },
    { ...payload, serviceId: 'unlisted' }, { ...payload, serviceId: 'interior' },
    { ...payload, serviceId: 'interior', vehicleSize: 'xl' }, { ...payload, vehicleSize: 'small' },
    { ...payload, serviceId: 'unsure', vehicleSize: 'small' }, { ...payload, quote: '€ 1' },
    { ...payload, price: 1 }, { ...payload, category: 'Друг' }, { ...payload, serviceName: 'Друго' },
  ]) await expectResponse(await handle(request(input)), 400, 'invalid')
  assert.equal(rows.length, 0)
  assert.equal(normalizeContact('Примерно Име', '+359 (00) 000 000').phone, '+35900000000')
})

test('rejects malformed, stream-oversized, unsupported and cross-origin requests', async () => {
  const { handle, providers } = setup()
  providers.limit = async () => assert.fail('invalid requests must not reach rate limiting')
  await expectResponse(await handle(request('{oops')), 400, 'malformed')
  await expectResponse(await handle(request('{}'.padEnd(4097, ' '))), 413, 'too_large')
  await expectResponse(await handle(request(payload, { headers: { 'content-length': '4097' } })), 413, 'too_large')
  await expectResponse(await handle(request(payload, { headers: { 'content-type': 'text/plain' } })), 415, 'unsupported')
  await expectResponse(await handle(request(payload, { headers: { 'content-encoding': 'gzip' } })), 415, 'unsupported')
  await expectResponse(await handle(request(payload, { headers: { origin: 'https://foreign.example.test' } })), 403, 'forbidden')
  await expectResponse(await handle(request(payload, { headers: { 'sec-fetch-site': 'same-site' } })), 403, 'forbidden')
  await expectResponse(await handle(request(payload, { query: '?receipt=0' })), 400, 'malformed')
})

test('honeypot, rate and challenge failures stop before any lead write', async () => {
  const { handle, providers, rows } = setup()
  providers.limit = async () => assert.fail('honeypots and absent challenges must not pass')
  await expectResponse(await handle(request({ ...payload, website: 'bot' })), 403, 'forbidden')
  await expectResponse(await handle(request({ ...payload, token: '' })), 403, 'challenge')
  providers.limit = async () => 'rate_limited'
  const limited = await handle(request())
  assert.equal(limited.headers.get('retry-after'), '60')
  await expectResponse(limited, 429, 'rate_limited')
  providers.limit = async () => 'unavailable'
  await expectResponse(await handle(request()), 503, 'unavailable')
  providers.limit = async () => 'allow'
  providers.verify = async () => 'challenge'
  await expectResponse(await handle(request()), 403, 'challenge')
  providers.verify = async () => 'unavailable'
  await expectResponse(await handle(request()), 503, 'unavailable')
  assert.equal(rows.length, 0)
})

test('the production gate requires independent client config, server settings and the Vercel production context', () => {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'production', VERCEL: '1', VERCEL_ENV: 'production', INQUIRY_MODE: 'production',
    INQUIRY_ORIGIN: origin, INQUIRY_APPS_SCRIPT_URL: settings.appsScriptUrl,
    INQUIRY_APPS_SCRIPT_SECRET: settings.appsScriptSecret, INQUIRY_RATE_LIMIT_ID: settings.rateLimitId,
    INQUIRY_TURNSTILE_SITE_KEY: '0xFixturePublicKey', INQUIRY_TURNSTILE_SECRET: '0xFixturePrivateKey',
  }
  const policy = { controller: 'Измислено студио', contactEmail: 'privacy@example.test', purpose: 'Тест',
    legalBasis: 'Тест', retention: 'Тест', recipients: 'Тест', rights: 'Тест' }
  const alternate: typeof studio = { ...studio, mode: 'studio', name: 'Измислено студио',
    contact: { phone: { label: 'Примерен телефон', number: '+000000000' } }, privacy: { production: policy } }

  assert.equal(getInquiryDeployment(env, studio).mode, 'demo')
  assert.equal(getInquiryDeployment({ ...env, VERCEL_ENV: 'preview' }, alternate).mode, 'unavailable')
  assert.equal(getInquiryDeployment({ ...env, VERCEL: undefined }, alternate).mode, 'unavailable')
  assert.equal(getInquiryDeployment({ ...env, INQUIRY_ORIGIN: origin + '/not-origin' }, alternate).mode, 'unavailable')
  for (const url of [settings.appsScriptUrl.replace('/exec', '/dev'), settings.appsScriptUrl + '?foo=bar',
    'https://script.google.com.example.test/macros/s/fixture/exec']) {
    assert.equal(getInquiryDeployment({ ...env, INQUIRY_APPS_SCRIPT_URL: url }, alternate).mode, 'unavailable')
  }
  assert.equal(getInquiryDeployment({ ...env, INQUIRY_APPS_SCRIPT_SECRET: 'too-short' }, alternate).mode, 'unavailable')
  assert.equal(getInquiryDeployment({ ...env, INQUIRY_RATE_LIMIT_ID: undefined }, alternate).mode, 'unavailable')
  assert.equal(getInquiryDeployment(env, { ...alternate, privacy: {} }).mode, 'unavailable')
  assert.equal(getInquiryDeployment(env, { ...alternate, contact: {} }).mode, 'unavailable')
  assert.equal(getInquiryDeployment(env, alternate).mode, 'production')
})

test('a new inquiry requires a literal true privacy acknowledgment before abuse checks or storage', async () => {
  const { handle, providers, commands } = setup()
  providers.limit = async () => assert.fail('invalid acknowledgment must not reach rate limiting')
  for (const privacyAcknowledged of [undefined, false, 'true', 1]) {
    await expectResponse(await handle(request({ ...payload, privacyAcknowledged })), 400, 'invalid')
  }
  assert.equal(commands.length, 0)
})

test('a retryable storage response allows another submission with the same ID and a fresh challenge', async () => {
  const { handle, providers } = setup()
  const tokens: string[] = []
  providers.verify = async token => {
    if (tokens.includes(token)) return 'challenge'
    tokens.push(token)
    return 'allow'
  }
  let attempts = 0
  providers.store = async command => {
    assert.equal(command.operation, 'submit')
    assert.equal(command.inquiry.id, id)
    return ++attempts === 1 ? 'unavailable' : 'created'
  }
  await expectResponse(await handle(request()), 503, 'unavailable')
  await expectResponse(await handle(request()), 403, 'challenge')
  await expectResponse(await handle(request({ ...payload, token: 'fresh-challenge' })), 201, 'accepted')
  assert.equal(attempts, 2)
})

test('receipt sends only normalized identity and remains available for a retired catalog selection', async () => {
  const { handle, commands } = setup()
  const input = { ...payload, id: id.toUpperCase(), serviceId: 'old-package', vehicleSize: 'small', email: undefined, privacyAcknowledged: undefined }
  const response = await expectResponse(await handle(request(input, { query: '?receipt=1' })), 200, 'accepted')
  assert.equal(response.id, input.id)
  assert.deepEqual(commands, [{
    operation: 'receipt',
    inquiry: { id, name: 'Примерно Име', phone: '0800000000', serviceId: 'old-package', vehicleSize: 'small' },
  }])
})

test('Turnstile validates action and hostname and fails closed on temporary provider errors', async () => {
  const success = { success: true, hostname: 'studio.example.test', action: turnstileAction }
  for (const [body, outcome] of [
    [success, 'allow'], [{ ...success, hostname: 'other.example.test' }, 'challenge'],
    [{ ...success, action: 'other' }, 'challenge'],
    [{ success: false, 'error-codes': ['timeout-or-duplicate'] }, 'challenge'],
    [{ success: false, 'error-codes': ['internal-error'] }, 'unavailable'],
    [{ unexpected: 'fixture' }, 'unavailable'],
  ] as const) {
    const verify = verifyTurnstile(settings, async (_url, options) => {
      assert.deepEqual(JSON.parse(String(options?.body)), { secret: settings.turnstileSecret, response: 'fixture-token' })
      assert(options?.signal)
      return Response.json(body)
    })
    assert.equal(await verify('fixture-token', signal), outcome)
  }
  const verify = verifyTurnstile(settings, async () => { throw new DOMException('fixture', 'TimeoutError') })
  assert.equal(await verify('fixture-token', signal), 'unavailable')
})

test('Vercel Firewall scopes the session to the incoming host and fails closed', async () => {
  for (const [result, outcome] of [
    [{ rateLimited: false }, 'allow'], [{ rateLimited: true }, 'rate_limited'],
    [{ rateLimited: false, error: 'not-found' }, 'unavailable'], [{ rateLimited: true, error: 'blocked' }, 'rate_limited'],
  ] as const) {
    const limit = vercelRateLimit(settings, async (id, options) => {
      assert.equal(id, settings.rateLimitId)
      assert.equal(options?.timeout, 2000)
      assert(options?.headers instanceof Headers)
      assert.deepEqual([...options.headers], [
        ['cookie', '_vercel_jwt=fixture-session'],
        ['host', 'studio.example.test'],
        ['x-forwarded-for', '192.0.2.1'],
        ['x-real-ip', '192.0.2.1'],
      ])
      return result
    })
    assert.equal(await limit(new Request('https://localhost:3000/api/inquiries', { headers: {
      host: 'studio.example.test',
      'x-real-ip': '192.0.2.1',
      'x-forwarded-for': '198.51.100.1, 198.51.100.2',
      cookie: 'unrelated=fixture; _vercel_jwt=fixture-session; another=fixture',
      authorization: 'Bearer fixture',
    } })), outcome)
  }

  const reject = vercelRateLimit(settings, async () => assert.fail('invalid host/IP must not reach the SDK'))
  for (const headers of [{}, { host: 'foreign.example.test', 'x-real-ip': '192.0.2.1' },
    { host: 'studio.example.test', 'x-real-ip': 'not-an-ip' }, { host: 'studio.example.test', 'x-forwarded-for': '192.0.2.1' }]) {
    assert.equal(await reject(request(payload, { headers: Object.fromEntries(Object.entries(headers).filter(([, value]) => value !== undefined)) as Record<string, string> })), 'unavailable')
  }
})

test('Vercel Firewall SDK sends the protected edge request with a complete IP context', async (t) => {
  const runtimeEnv: Record<string, string | undefined> = process.env
  const previous = runtimeEnv.NODE_ENV
  runtimeEnv.NODE_ENV = 'production'
  let status = 204
  const outbound = t.mock.method(globalThis, 'fetch', async (input: string, init?: RequestInit) => {
    assert.equal(input, `${origin}/.well-known/vercel/rate-limit-api/${settings.rateLimitId}`)
    assert.equal(init?.redirect, 'manual')
    const headers = new Headers(init?.headers)
    assert.equal(headers.get('cookie'), '_vercel_jwt=fixture-session')
    assert.equal(headers.get('x-real-ip'), '192.0.2.1')
    assert.equal(headers.get('x-forwarded-for'), '192.0.2.1')
    assert.match(headers.get('x-vercel-rate-limit-key') ?? '', /^192\.0\.2\.1-[0-9a-f]{64}$/)
    assert.equal(headers.get('x-rr-authorization'), null)
    return new Response(null, { status })
  })
  try {
    const limit = vercelRateLimit(settings)
    const input = request(payload, { headers: {
      host: 'studio.example.test', 'x-real-ip': '192.0.2.1',
      cookie: '_vercel_jwt=fixture-session; private=unused', authorization: 'Bearer fixture',
    } })
    assert.equal(await limit(input), 'allow')
    status = 429
    assert.equal(await limit(input), 'rate_limited')
    status = 302
    assert.equal(await limit(input), 'unavailable')
    assert.equal(outbound.mock.callCount(), 3)
  } finally {
    if (previous === undefined) delete runtimeEnv.NODE_ENV
    else runtimeEnv.NODE_ENV = previous
  }
})

test('customer email is required, normalized and forwarded with new submissions and receipts', async () => {
  const { handle, commands } = setup()
  for (const email of [undefined, '', 'a@example.test,b@example.test', 'a@example.test\r\nBcc: b@example.test', 'Name <a@example.test>', 'a..b@example.test']) {
    await expectResponse(await handle(request({ ...payload, email })), 400, 'invalid')
  }
  assert.equal(commands.length, 0)
  await expectResponse(await handle(request()), 201, 'accepted')
  await expectResponse(await handle(request(payload, { query: '?receipt=1' })), 200, 'accepted')
  assert.deepEqual(commands.map(({ inquiry }) => inquiry.email), ['Customer@example.test', 'Customer@example.test'])
})
