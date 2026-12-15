import { sendInquiry } from '../lib/inquiries/client'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { inquiryGroups } from '../config/inquiry'
import { activeFaqs, activeFragrance, activeMaterials, activeResults, activeSections } from '../config/sections'
import { fragrances, studio } from '../config/site'
import { getQuote, sizes } from '../data/studio'
import { test } from 'node:test'
import { normalizeContact, turnstileAction } from '../lib/inquiries/contact'
import { getInquiryDeployment, type ProductionSettings } from '../lib/inquiries/env'
import { createInquiryHandler, type InquiryHandlerDependencies } from '../lib/inquiries/handler'
import { verifyTurnstile } from '../lib/inquiries/protection'
import type { InquiryCommand, Lead } from '../lib/inquiries/submit'

const origin = 'https://studio.example.test'
const id = 'c0d5df70-aab8-470e-80ec-ec4504a67d16'
const payload = { id, name: '  Примерно  Име  ', phone: '080 (000) 0000', email: 'Customer@EXAMPLE.test', serviceId: 'deep-clean', token: 'test-challenge', privacyAcknowledged: true }
const settings: ProductionSettings = {
  origin, appsScriptUrl: 'https://script.google.com/macros/s/fixture-deployment/exec',
  appsScriptSecret: 'a'.repeat(64),
  turnstileSiteKey: 'fixture-only', turnstileSecret: 'fixture-only',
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

test('catalog compatibility: original nine package prices match the inquiry UI and server', async () => {
  const { handle, rows } = setup()
  assert.deepEqual(inquiryGroups[0].choices.map(({ id }) => id), ['interior', 'complete', 'correction'])
  assert.deepEqual(sizes.map(({ id }) => id), ['small', 'medium', 'large'])
  for (const [serviceId, prices] of [
    ['interior', [89, 109, 129]], ['complete', [169, 199, 239]], ['correction', [329, 369, 429]],
  ] as const) {
    for (const [index, { id: vehicleSize, label }] of sizes.entries()) {
      const price = `от ${prices[index]} €`
      await expectResponse(await handle(request({ ...payload, id: randomUUID(), serviceId, vehicleSize })), 201, 'accepted')
      assert.equal(getQuote(serviceId, vehicleSize).price, price)
      assert.equal(rows.at(-1)?.quote, price)
      assert.equal(rows.at(-1)?.vehicleLabel, label)
    }
  }
})

test('catalog compatibility: all sixteen services and their original quotes reach the server', async () => {
  const { handle, rows } = setup()
  const expected = [
    ['cabin', [['deep-clean', 'от 89 €'], ['extraction', 'от 69 €'], ['leather', 'от 49 €'], ['odours', 'След оглед']]],
    ['outside', [['wash', 'от 39 €'], ['decontamination', 'от 59 €'], ['wheels', 'от 35 €']]],
    ['paint', [['one-step', 'от 179 €'], ['multi-step', 'След оглед'], ['headlights', 'от 69 € за чифт']]],
    ['protection', [['wax', 'от 49 €'], ['coating', 'от 259 €'], ['film', 'След оглед и според зоната']]],
    ['extras', [['windshield', 'от 35 €'], ['engine', 'от 49 €'], ['scent', 'По избор']]],
  ] as const
  assert.deepEqual(inquiryGroups.slice(1).map(group => [group.id, group.choices.map(({ id }) => id)]),
    expected.map(([id, entries]) => [id, entries.map(([serviceId]) => serviceId)]))
  for (const [, entries] of expected) {
    for (const [serviceId, quote] of entries) {
      await expectResponse(await handle(request({ ...payload, id: randomUUID(), serviceId })), 201, 'accepted')
      assert.equal(getQuote(serviceId, 'small').price, quote)
      assert.equal(rows.at(-1)?.quote, quote)
      assert.equal(rows.at(-1)?.priced, quote.startsWith('от '))
      assert.equal(rows.at(-1)?.vehicleLabel, '')
    }
  }
  await expectResponse(await handle(request({ ...payload, id: randomUUID(), serviceId: 'unsure' })), 201, 'accepted')
  assert.equal(rows.at(-1)?.quote, 'След оглед')
})

test('catalog compatibility: protection materials, fragrance options and labeled gallery are active in studio mode', () => {
  assert.equal(studio.mode, 'studio')
  assert.equal(studio.seo.index, false)
  assert.deepEqual(activeMaterials.map(({ id }) => id), ['compounds', 'ppf', 'ceramic', 'upholstery'])
  assert.deepEqual(fragrances.map(({ id }) => id), ['citrus', 'cotton', 'cedar', 'none'])
  assert.equal(activeFragrance?.image, '/images/fragrances.webp')
  assert(activeFaqs.some(({ id }) => id === 'ceramic-protection'))
  assert(activeSections.some(({ id }) => id === 'results'))
  assert.equal(studio.visualization, 'Демо визуализация')
  assert.deepEqual(activeResults.map(({ id, demoOnly }) => [id, demoOnly]), [['golf', true], ['bmw', true]])
  for (const asset of [...activeMaterials.map(({ image }) => image), activeFragrance?.image,
    ...activeResults.flatMap(({ before, after }) => [before, after])]) {
    assert(asset && existsSync('public' + asset))
  }
})

test('rejects invalid contacts, IDs, extra business values and illegal service/size pairs before providers', async () => {
  const { handle, rows, providers } = setup()
  providers.verify = async () => assert.fail('invalid submissions must not reach Turnstile')
  for (const input of [
    {}, { name: '' }, { phone: '12' }, { ...payload, id: 'invalid' }, { ...payload, name: 'A'.repeat(101) },
    { ...payload, name: '=2+2' }, { ...payload, name: 'Примерно\nИме' },
    { ...payload, phone: '+0800000000=1' }, { ...payload, phone: '080\t0000000' },
    { ...payload, serviceId: 'unlisted' }, { ...payload, serviceId: 'interior' },
    { ...payload, serviceId: 'correction' }, { ...payload, serviceId: 'scent', vehicleSize: 'small' },
    { ...payload, serviceId: 'interior', vehicleSize: 'xl' }, { ...payload, vehicleSize: 'small' },
    { ...payload, serviceId: 'unsure', vehicleSize: 'small' }, { ...payload, quote: '€ 1' },
    { ...payload, price: 1 }, { ...payload, category: 'Друг' }, { ...payload, serviceName: 'Друго' },
  ]) await expectResponse(await handle(request(input)), 400, 'invalid')
  assert.equal(rows.length, 0)
  assert.equal(normalizeContact('Примерно Име', '+359 (00) 000 000').phone, '+35900000000')
})

test('rejects malformed, stream-oversized, unsupported and cross-origin requests', async () => {
  const { handle, providers } = setup()
  providers.verify = async () => assert.fail('invalid requests must not reach Turnstile')
  await expectResponse(await handle(request('{oops')), 400, 'malformed')
  await expectResponse(await handle(request('{}'.padEnd(4097, ' '))), 413, 'too_large')
  await expectResponse(await handle(request(payload, { headers: { 'content-length': '4097' } })), 413, 'too_large')
  await expectResponse(await handle(request(payload, { headers: { 'content-type': 'text/plain' } })), 415, 'unsupported')
  await expectResponse(await handle(request(payload, { headers: { 'content-encoding': 'gzip' } })), 415, 'unsupported')
  await expectResponse(await handle(request(payload, { headers: { origin: 'https://foreign.example.test' } })), 403, 'forbidden')
  await expectResponse(await handle(request(payload, { headers: { 'sec-fetch-site': 'same-site' } })), 403, 'forbidden')
  await expectResponse(await handle(request(payload, { query: '?receipt=0' })), 400, 'malformed')
})

test('honeypot and challenge failures stop before any lead write', async () => {
  const { handle, providers, rows } = setup()
  providers.verify = async () => assert.fail('honeypots and absent challenges must not pass')
  await expectResponse(await handle(request({ ...payload, website: 'bot' })), 403, 'forbidden')
  await expectResponse(await handle(request({ ...payload, token: '' })), 403, 'challenge')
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
    INQUIRY_APPS_SCRIPT_SECRET: settings.appsScriptSecret,
    INQUIRY_TURNSTILE_SITE_KEY: '0xFixturePublicKey', INQUIRY_TURNSTILE_SECRET: '0xFixturePrivateKey',
  }
  const policy = { controller: 'Измислено студио', contactEmail: 'privacy@example.test', purpose: 'Тест',
    legalBasis: 'Тест', retention: 'Тест', recipients: 'Тест', rights: 'Тест' }
  const alternate: typeof studio = { ...studio, mode: 'studio', name: 'Измислено студио',
    contact: { phone: { label: 'Примерен телефон', number: '+000000000' } }, privacy: { production: policy } }

  assert.equal(getInquiryDeployment(env, { ...studio, mode: 'demo' }).mode, 'demo')
  assert.equal(getInquiryDeployment({ ...env, VERCEL_ENV: 'preview' }, alternate).mode, 'unavailable')
  assert.equal(getInquiryDeployment({ ...env, VERCEL: undefined }, alternate).mode, 'unavailable')
  assert.equal(getInquiryDeployment({ ...env, INQUIRY_ORIGIN: origin + '/not-origin' }, alternate).mode, 'unavailable')
  for (const url of [settings.appsScriptUrl.replace('/exec', '/dev'), settings.appsScriptUrl + '?foo=bar',
    'https://script.google.com.example.test/macros/s/fixture/exec']) {
    assert.equal(getInquiryDeployment({ ...env, INQUIRY_APPS_SCRIPT_URL: url }, alternate).mode, 'unavailable')
  }
  assert.equal(getInquiryDeployment({ ...env, INQUIRY_APPS_SCRIPT_SECRET: 'too-short' }, alternate).mode, 'unavailable')
  assert.equal(getInquiryDeployment(env, { ...alternate, privacy: {} }).mode, 'unavailable')
  assert.equal(getInquiryDeployment(env, { ...alternate, contact: {} }).mode, 'unavailable')
  assert.equal(getInquiryDeployment(env, alternate).mode, 'production')
})

test('a new inquiry requires a literal true privacy acknowledgment before abuse checks or storage', async () => {
  const { handle, providers, commands } = setup()
  providers.verify = async () => assert.fail('invalid acknowledgment must not reach Turnstile')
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

test('native WAF HTTP 429 keeps the original submit or receipt operation retryable', async () => {
  const draft = { id, name: 'Примерно Име', phone: '0800000000', email: 'customer@example.test', serviceId: 'deep-clean' }
  for (const receipt of [false, true]) {
    for (const responseBody of [null, '<html>Too Many Requests</html>', '{"code":"rate_limited"}']) {
      const result = await sendInquiry(draft, 'fresh-token', '', receipt, async (url, options) => {
        assert.equal(url, receipt ? '/api/inquiries?receipt=1' : '/api/inquiries')
        assert.equal(JSON.parse(String(options?.body)).id, id)
        return new Response(responseBody, { status: 429 })
      })
      assert.equal(result, 'rate_limited')
    }
  }
})
