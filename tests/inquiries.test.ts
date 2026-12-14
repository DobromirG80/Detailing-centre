import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { studio } from '../config/site'
import { normalizeContact, turnstileAction } from '../lib/inquiries/contact'
import { resendNotification } from '../lib/inquiries/email'
import { getInquiryDeployment, type ProductionSettings } from '../lib/inquiries/env'
import { createSheetsAccessToken } from '../lib/inquiries/google-auth'
import { createInquiryHandler, type InquiryHandlerDependencies } from '../lib/inquiries/handler'
import { vercelRateLimit, verifyTurnstile } from '../lib/inquiries/protection'
import { googleSheets, leadHeaders } from '../lib/inquiries/sheets'
import { resolveSelection, type Lead } from '../lib/inquiries/submit'

const origin = 'https://studio.example.test'
const providerId = 'c7234382-85de-478b-909f-b13bedd97f1f'
const id = 'c0d5df70-aab8-470e-80ec-ec4504a67d16'
const payload = { id, name: '  Примерно  Име  ', phone: '080 (000) 0000', serviceId: 'deep-clean', token: 'test-challenge' }
const settings: ProductionSettings = {
  origin, googleEmail: 'fixture@sample.iam.gserviceaccount.com', googleProjectNumber: '123456789012',
  googlePoolId: 'fixture-pool', googleProviderId: 'fixture-provider',
  spreadsheetId: 'fixture_sheet', sheetTab: "Тест 'A'", resendKey: 'fixture-only',
  emailFrom: 'sender@example.test', emailTo: 'recipient@example.test',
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
  const logs: string[] = []
  const rows: Lead[] = []
  const sent: Lead[] = []
  const statuses: string[] = []
  const providers: InquiryHandlerDependencies = {
    sheets: {
      find: async (id) => rows.find((row) => row.id === id),
      append: async (lead) => { rows.push(lead); return 'saved' },
      markNotified: async (_lead, value) => { statuses.push(value) },
    },
    notify: async (lead) => { assert(rows.some(({ id }) => id === lead.id)); sent.push(lead); return providerId },
    limit: async () => 'allow',
    verify: async () => 'allow',
    log: (event) => logs.push(event),
  }
  return { handle: createInquiryHandler(origin, providers), providers, rows, sent, statuses, logs }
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

test('confirmed lead uses normalized contacts, authoritative price, Sofia time and Sheets-first ordering', async () => {
  const { handle, rows, sent, statuses, logs } = setup()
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
  assert.deepEqual(sent, rows)
  assert.deepEqual(statuses, [providerId])
  assert.deepEqual(logs, [])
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
    INQUIRY_ORIGIN: origin, INQUIRY_GOOGLE_CLIENT_EMAIL: settings.googleEmail,
    INQUIRY_GOOGLE_PROJECT_NUMBER: settings.googleProjectNumber, INQUIRY_GOOGLE_WIF_POOL_ID: settings.googlePoolId,
    INQUIRY_GOOGLE_WIF_PROVIDER_ID: settings.googleProviderId, INQUIRY_SHEET_ID: settings.spreadsheetId,
    INQUIRY_SHEET_TAB: settings.sheetTab, INQUIRY_EMAIL_FROM: settings.emailFrom, INQUIRY_EMAIL_TO: settings.emailTo,
    INQUIRY_RESEND_KEY: 're_fixture_placeholder', INQUIRY_RATE_LIMIT_ID: settings.rateLimitId,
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
  assert.equal(getInquiryDeployment({ ...env, INQUIRY_GOOGLE_PROJECT_NUMBER: 'demo-project' }, alternate).mode, 'unavailable')
  assert.equal(getInquiryDeployment({ ...env, INQUIRY_GOOGLE_WIF_POOL_ID: 'not/a/pool' }, alternate).mode, 'unavailable')
  assert.equal(getInquiryDeployment({ ...env, INQUIRY_GOOGLE_WIF_PROVIDER_ID: undefined }, alternate).mode, 'unavailable')
  assert.equal(getInquiryDeployment({ ...env, INQUIRY_RATE_LIMIT_ID: undefined }, alternate).mode, 'unavailable')
  assert.equal(getInquiryDeployment(env, { ...alternate, privacy: {} }).mode, 'unavailable')
  assert.equal(getInquiryDeployment(env, { ...alternate, contact: {} }).mode, 'unavailable')
  assert.equal(getInquiryDeployment(env, alternate).mode, 'production')
})

test('sequential retries and receipts confirm only matching normalized data and never notify again', async () => {
  const { handle, rows, sent } = setup()
  await expectResponse(await handle(request()), 201, 'accepted')
  const input = { ...payload, name: 'Примерно Име', phone: '0800000000', token: 'refreshed' }
  assert.equal((await expectResponse(await handle(request(input)), 200, 'accepted')).id, id)
  assert.equal((await expectResponse(await handle(request(input, { query: '?receipt=1' })), 200, 'accepted')).id, id)
  await expectResponse(await handle(request({ ...input, serviceId: 'odours' })), 409, 'conflict')
  await expectResponse(await handle(request({ ...input, phone: '0890000000' }, { query: '?receipt=1' })), 409, 'conflict')
  assert.equal(rows.length, 1)
  assert.equal(sent.length, 1)
})

test('concurrent misses can append two rows but use a single original message and idempotency key', async () => {
  const { handle, rows, providers } = setup()
  let release!: () => void
  const barrier = new Promise<void>((resolve) => { release = resolve })
  let readers = 0
  providers.sheets.find = async (leadId) => {
    if (readers >= 2) return rows.find((row) => row.id === leadId)
    if (++readers === 2) release()
    await barrier
    return undefined
  }
  providers.sheets.append = async (lead) => {
    rows.push({ ...lead, localTime: rows.length ? '2026-01-01 03:00:02' : '2026-01-01 03:00:01' })
    return 'saved'
  }
  const bodies: string[] = []
  const acceptedKeys = new Set<string>()
  providers.notify = resendNotification(settings, studio.name, async (_url, options) => {
    bodies.push(String(options?.body))
    acceptedKeys.add(new Headers(options?.headers).get('idempotency-key') ?? '')
    return Response.json({ id: providerId })
  })
  const responses = await Promise.all([handle(request()), handle(request({ ...payload, token: 'independent' }))])
  assert.deepEqual(responses.map(({ status }) => status), [201, 201])
  assert.equal(rows.length, 2)
  assert.equal(bodies.length, 2)
  assert.equal(bodies[0], bodies[1])
  assert.match(bodies[0], /03:00:01/)
  assert.deepEqual([...acceptedKeys], [`inquiry/${id}`])
})

test('explicit no-write failure permits same-ID retry; read failure prevents any append', async () => {
  const { handle, providers, rows, sent, logs } = setup()
  const append = providers.sheets.append
  providers.sheets.find = async () => { throw new Error('test provider information') }
  await expectResponse(await handle(request()), 503, 'unavailable')
  providers.sheets.find = async () => undefined
  providers.sheets.append = async () => 'rejected'
  await expectResponse(await handle(request()), 503, 'unavailable')
  assert.equal(rows.length, 0)
  assert.deepEqual(sent, [])
  providers.sheets.find = async (id) => rows.find((row) => row.id === id)
  providers.sheets.append = append
  await expectResponse(await handle(request({ ...payload, token: 'new-token' })), 201, 'accepted')
  assert.deepEqual(logs, ['sheets-read', 'sheets-write'])
})

test('ambiguous writes remain read-only during recovery and a later lookup confirms a delayed row', async () => {
  const { handle, providers, rows, sent, logs } = setup()
  let delayed: Lead | undefined
  let writes = 0
  providers.sheets.append = async (lead) => { delayed = lead; writes++; return 'unknown' }
  await expectResponse(await handle(request()), 202, 'pending')
  await expectResponse(await handle(request({ ...payload, token: 'fresh-one' }, { query: '?receipt=1' })), 202, 'pending')
  assert(delayed)
  rows.push(delayed)
  await expectResponse(await handle(request({ ...payload, token: 'fresh-two' }, { query: '?receipt=1' })), 200, 'accepted')
  assert.equal(writes, 1)
  assert.equal(sent.length, 0)
  assert.deepEqual(logs, ['sheets-ambiguous'])
})

test('bounded post-append lookup can confirm a write despite an ambiguous provider reply', async () => {
  const { handle, providers, rows, sent, logs } = setup()
  providers.sheets.append = async (lead) => { rows.push(lead); return 'unknown' }
  await expectResponse(await handle(request()), 201, 'accepted')
  assert.deepEqual(sent, rows)
  assert.deepEqual(logs, ['sheets-ambiguous'])
})

test('a provider write acknowledgement without a readable row stays pending and does not send email', async () => {
  const { handle, providers, sent, logs } = setup()
  providers.sheets.append = async () => 'saved'
  await expectResponse(await handle(request()), 202, 'pending')
  assert.deepEqual(sent, [])
  assert.deepEqual(logs, ['sheets-unconfirmed'])
})

test('stored leads stay accepted after notification or technical status failure', async () => {
  const first = setup()
  first.providers.notify = async () => { throw new Error('private provider reply fixture') }
  await expectResponse(await first.handle(request()), 201, 'accepted')
  assert.equal(first.rows.length, 1)
  assert.deepEqual(first.statuses, [])
  assert.deepEqual(first.logs, ['notification'])
  const second = setup()
  second.providers.sheets.markNotified = async () => { throw new Error('status failure fixture') }
  await expectResponse(await second.handle(request()), 201, 'accepted')
  assert.deepEqual(second.sent, second.rows)
  assert.deepEqual(second.logs, ['notification-status'])
})

test('Google appends to column A with a values-only field mask and verifies the row before updating K–L', async () => {
  const { handle, providers } = setup()
  let cells: string[] | undefined
  let calls = 0
  providers.sheets = googleSheets(settings, async (input, options) => {
    calls++
    const url = new URL(String(input))
    assert.equal(url.hostname, 'sheets.googleapis.com')
    assert.equal(options?.redirect, 'error')
    if (url.searchParams.has('ranges')) {
      assert.equal(url.searchParams.get('ranges'), "'Тест ''A'''!A1")
      assert.equal(url.searchParams.get('fields'), 'sheets(properties(sheetId,title))')
      return Response.json({ sheets: [{ properties: { sheetId: 0, title: settings.sheetTab } }] })
    }
    if (options?.method === 'POST') {
      assert(url.pathname.endsWith(':batchUpdate'))
      const { requests } = JSON.parse(String(options.body))
      assert.equal(requests.length, 1)
      const { appendCells } = requests[0]
      assert.equal(appendCells.sheetId, 0)
      assert.equal(appendCells.fields, 'userEnteredValue')
      assert.equal(appendCells.rows.length, 1)
      cells = appendCells.rows[0].values.map((cell: { userEnteredValue: { stringValue: string } }) => {
        assert.deepEqual(Object.keys(cell), ['userEnteredValue'])
        assert.deepEqual(Object.keys(cell.userEnteredValue), ['stringValue'])
        return cell.userEnteredValue.stringValue
      })
      assert.deepEqual(cells?.slice(2, 12), ['Примерно Име', '+35900000000', 'Интериор',
        'Третиране на миризми', '', '', 'Ново', '', 'За проверка', ''])
      assert.equal(cells?.length, leadHeaders.length)
      assert.equal(cells?.at(-1), 'След оглед')
      return Response.json({ replies: [{}] })
    }
    const range = decodeURIComponent(url.pathname.split('/').at(-1) ?? '')
    assert.match(range, /^'Тест ''A'''!/)
    if (options?.method === 'PUT') {
      assert.match(range, /!K3:L3$/)
      assert.equal(url.searchParams.get('valueInputOption'), 'RAW')
      assert.deepEqual(JSON.parse(String(options.body)), { values: [['Приет от доставчика', providerId]] })
      return Response.json({ updatedRows: 1 })
    }
    if (!range.endsWith('!A2:B')) assert.match(range, /!A3:P3$/)
    const shiftedRow = ['', 'older-shifted-id']
    const values = range.endsWith('!A2:B') ? (cells ? [shiftedRow, [id, cells[1]]] : [shiftedRow]) : [cells]
    return Response.json({ range, values })
  }, async () => 'synthetic-access-token')
  providers.notify = async () => providerId
  await expectResponse(await handle(request({ ...payload, phone: '+359 (00) 000 000', serviceId: 'odours' })), 201, 'accepted')
  assert.equal(calls, 8)
})

test('a previously shifted row can be confirmed or replayed without appending or notifying', async () => {
  const { handle, providers, sent } = setup()
  const cells = [id, '2026-12-12 15:15:04', 'Примерно Име', '0800000000', 'Интериор',
    'Детайлно почистване', '', 'от 89 €', 'Ново', '', 'За проверка', '', '2026-12-12T13:15:04.000Z',
    payload.serviceId, '', 'от 89 €']
  providers.sheets = googleSheets(settings, async (input, options) => {
    assert.equal(options?.method, undefined)
    const range = decodeURIComponent(new URL(String(input)).pathname.split('/').at(-1) ?? '')
    if (range.endsWith('!A2:B')) return Response.json({ range, values: [['', id]] })
    assert(range.endsWith('!B2:Q2'))
    return Response.json({ range, values: [cells] })
  }, async () => 'token')
  await expectResponse(await handle(request()), 200, 'accepted')
  await expectResponse(await handle(request({ ...payload, token: 'fresh' }, { query: '?receipt=1' })), 200, 'accepted')
  assert.deepEqual(sent, [])
})

test('Google aborts without another append; pre-append auth failure and provider outcomes are distinguishable', async () => {
  const lead: Lead = { ...payload, ...resolveSelection(payload.serviceId)!, savedAt: new Date().toISOString(), localTime: '2026-01-01 03:00:00' }
  let calls = 0
  const failAuth = googleSheets(settings, async () => { calls++; throw Error() }, async () => null)
  assert.equal(await failAuth.append(lead, signal), 'rejected')
  assert.equal(calls, 0)
  const expired = AbortSignal.abort()
  assert.equal(await failAuth.append(lead, expired), 'rejected')
  const lookup = () => Response.json({ sheets: [{ properties: { sheetId: 1, title: settings.sheetTab } }] })
  const failedLookup = googleSheets(settings, async () => { throw new DOMException('fixture', 'TimeoutError') }, async () => 'token')
  assert.equal(await failedLookup.append(lead, signal), 'rejected')
  const transport = googleSheets(settings, async (_input, options) => {
    if (!options?.method) return lookup()
    calls++
    throw new DOMException('fixture', 'TimeoutError')
  }, async () => 'token')
  assert.equal(await transport.append(lead, signal), 'unknown')
  assert.equal(calls, 1)
  for (const [status, outcome] of [[429, 'rejected'], [403, 'rejected'], [500, 'unknown'], [200, 'unknown']] as const) {
    const sheets = googleSheets(settings, async (_input, options) => options?.method
      ? Response.json({}, { status }) : lookup(), async () => 'token')
    assert.equal(await sheets.append(lead, signal), outcome)
  }
})

test('Resend uses plain text, retries at most once with an identical body and key, and skips expired keys', async () => {
  const lead: Lead = { ...payload, ...resolveSelection(payload.serviceId)!, savedAt: new Date().toISOString(), localTime: '2026-01-01 03:00:00' }
  const attempts: RequestInit[] = []
  const send = resendNotification(settings, studio.name, async (_input, options) => {
    attempts.push(options ?? {})
    if (attempts.length === 1) throw new DOMException('fixture', 'TimeoutError')
    return Response.json({ id: providerId })
  })
  assert.equal(await send(lead, signal), providerId)
  assert.equal(attempts.length, 2)
  assert.equal(attempts[0].body, attempts[1].body)
  assert.equal(new Headers(attempts[0].headers).get('idempotency-key'), `inquiry/${id}`)
  assert.equal(new Headers(attempts[1].headers).get('idempotency-key'), `inquiry/${id}`)
  const mail = JSON.parse(String(attempts[0].body))
  assert(!('html' in mail))
  assert.match(mail.subject, new RegExp(id))
  assert.match(mail.text, /Europe\/Sofia/)
  assert.match(mail.text, /Категория: Интериор/)
  assert.match(mail.text, /от 89 €/)
  assert.equal(await send({ ...lead, savedAt: '2000-01-01T00:00:00Z' }, signal), undefined)
  assert.equal(attempts.length, 2)
  let rejections = 0
  const rejected = resendNotification(settings, studio.name, async () => { rejections++; return new Response(null, { status: 409 }) })
  assert.equal(await rejected(lead, signal), undefined)
  assert.equal(rejections, 1)
  let outages = 0
  const outage = resendNotification(settings, studio.name, async () => { outages++; return new Response(null, { status: 503 }) })
  assert.equal(await outage(lead, signal), undefined)
  assert.equal(outages, 2)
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

test('Vercel rate checking keeps its canonical host, scoped session, and fail-closed results', async () => {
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
        ['x-real-ip', '192.0.2.1'],
      ])
      return result
    })
    assert.equal(await limit(request(payload, { headers: {
      'x-real-ip': '192.0.2.1',
      cookie: 'unrelated=fixture; _vercel_jwt=fixture-session; another=fixture',
      host: 'different.example.test',
      authorization: 'Bearer fixture',
    } })), outcome)
    assert.equal(await limit(request()), 'unavailable')
  }
  const publicLimit = vercelRateLimit(settings, async (_id, options) => {
    assert(options?.headers instanceof Headers)
    assert.deepEqual([...options.headers], [['host', 'studio.example.test'], ['x-real-ip', '192.0.2.1']])
    return { rateLimited: false }
  })
  assert.equal(await publicLimit(request(payload, { headers: { 'x-real-ip': '192.0.2.1', cookie: 'unrelated=fixture' } })), 'allow')
  assert.equal(await publicLimit(new Request('https://different.example.test/api/inquiries', {
    headers: { 'x-real-ip': '192.0.2.1', cookie: '_vercel_jwt=fixture-session' },
  })), 'allow')
  const unavailable = vercelRateLimit(settings, async () => { throw new Error('outage fixture') })
  assert.equal(await unavailable(request(payload, { headers: { 'x-real-ip': '192.0.2.1' } })), 'unavailable')
})


test('outbound provider deadlines abort stalled transports, with one attempted Sheets append', async () => {
  let appends = 0
  const stuck: typeof fetch = async (_url, options) => {
    assert(options?.signal)
    await wait(10000, undefined, { signal: options.signal })
    throw new Error('test transport should have been aborted')
  }
  const sheets = googleSheets(settings, (url, options) => {
    if (!options?.method) return Promise.resolve(Response.json({ sheets: [{ properties: { sheetId: 1, title: settings.sheetTab } }] }))
    appends++
    return stuck(url, options)
  }, async () => 'token')
  const verify = verifyTurnstile(settings, stuck)
  const lead: Lead = { ...payload, ...resolveSelection(payload.serviceId)!, savedAt: new Date().toISOString(), localTime: '2026-01-01 03:00:00' }
  const now = performance.now()
  assert.deepEqual(await Promise.all([sheets.append(lead, signal), verify('fixture', signal)]), ['unknown', 'unavailable'])
  assert(performance.now() - now < 6500)
  assert.equal(appends, 1)
})

const fixtureProvider = '//iam.googleapis.com/projects/123456789012/locations/global/workloadIdentityPools/fixture-pool/providers/fixture-provider'
const stsUrl = 'https://sts.googleapis.com/v1/token'
const impersonationUrl = 'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/fixture%40sample.iam.gserviceaccount.com:generateAccessToken'
const googleStsReply = () => Response.json({
  access_token: 'fixture-sts-access', issued_token_type: 'urn:ietf:params:oauth:token-type:access_token',
  token_type: 'Bearer', expires_in: 3600,
})

test('keyless Sheets auth uses the Google audience, impersonates with Sheets scope and is request-local', async () => {
  const calls: string[] = []
  const audiences: string[] = []
  const getOidc = async ({ audience }: { audience: string }) => {
    audiences.push(audience)
    return 'fixture-oidc'
  }
  const exchange: typeof fetch = async (input, options) => {
    const req = new Request(input, options)
    calls.push(req.url)
    assert.equal(req.method, 'POST')
    assert.equal(req.redirect, 'error')
    if (req.url === stsUrl) {
      const body = new URLSearchParams(await req.text())
      assert.equal(body.get('audience'), fixtureProvider)
      assert.equal(body.get('subject_token'), 'fixture-oidc')
      assert.equal(body.get('subject_token_type'), 'urn:ietf:params:oauth:token-type:jwt')
      assert.equal(body.get('grant_type'), 'urn:ietf:params:oauth:grant-type:token-exchange')
      return googleStsReply()
    }

    assert.equal(req.url, impersonationUrl)
    assert.equal(req.headers.get('authorization'), 'Bearer fixture-sts-access')
    assert.deepEqual((await req.json()).scope, ['https://www.googleapis.com/auth/spreadsheets'])
    return Response.json({ accessToken: 'fixture-sheets-access', expireTime: new Date(Date.now() + 3600000).toISOString() })
  }

  const getAccess = createSheetsAccessToken(settings, getOidc, exchange)
  assert.deepEqual(calls, [])
  assert.deepEqual(await Promise.all([getAccess(signal), getAccess(signal)]), ['fixture-sheets-access', 'fixture-sheets-access'])
  assert.deepEqual(calls, [stsUrl, impersonationUrl])
  assert.deepEqual(audiences, [`https:${fixtureProvider}`])
  assert.equal(await createSheetsAccessToken(settings, getOidc, exchange)(signal), 'fixture-sheets-access')
  assert.deepEqual(calls, [stsUrl, impersonationUrl, stsUrl, impersonationUrl])
})

test('missing Vercel tokens and custom-audience exchange failures stop before Google', async () => {
  const neverGoogle: typeof fetch = async () => assert.fail('Unexpected Google credential exchange')
  for (const getOidc of [async () => '', async () => { throw new Error('fixture Vercel exchange failure') }]) {
    const getToken = createSheetsAccessToken(settings, getOidc, neverGoogle)
    await assert.rejects(getToken(signal))
  }
})

test('STS identity rejections and exchange outages fail closed before Sheets or Resend', async () => {
  // Google is the authority on claims. Simulate the provider rejecting each of these identities.
  for (const [subject, url, status] of [
    ['wrong-owner', stsUrl, 400], ['wrong-project', stsUrl, 400], ['preview', stsUrl, 400],
    ['sts-outage', stsUrl, 503], ['no-impersonation-binding', impersonationUrl, 403],
    ['impersonation-outage', impersonationUrl, 503],
  ] as const) {
    const calls: string[] = []
    const getToken = createSheetsAccessToken(settings, async () => subject, async (input, options) => {
      const req = new Request(input, options)
      calls.push(req.url)
      if (req.url === stsUrl) {
        assert.equal(new URLSearchParams(await req.text()).get('subject_token'), subject)
        if (url === impersonationUrl) return googleStsReply()
      }
      assert.equal(req.url, url)
      return Response.json({ error: 'synthetic-provider-error', error_description: 'synthetic-private-diagnostic' }, { status })
    })
    const { handle, providers, logs, sent } = setup()
    providers.sheets = googleSheets(settings, async () => assert.fail('Google Sheets must not be called'), getToken)
    await expectResponse(await handle(request()), 503, 'unavailable')
    assert.deepEqual(logs, ['sheets-read'])
    assert.equal(sent.length, 0)
    assert.deepEqual(calls, url === stsUrl ? [stsUrl] : [stsUrl, impersonationUrl])
  }
})

test('aborting while Vercel exchanges its token stops the wait and prevents a late Google exchange', async () => {
  const controller = new AbortController()
  const token = Promise.withResolvers<string>()
  let exchangeCalls = 0
  const getToken = createSheetsAccessToken(settings, () => token.promise, async () => {
    exchangeCalls++
    throw new Error('late Google exchange')
  })
  const pendingToken = getToken(controller.signal)
  controller.abort()
  await assert.rejects(pendingToken, { name: 'AbortError' })
  token.resolve('fixture-late-token')
  await wait(0)
  assert.equal(exchangeCalls, 0)
})

test('installed Vercel SDK requests the provider-specific audience from function context', async (t) => {
  const expiry = Math.floor(Date.now() / 1000) + 3600
  const runtimeToken = `fixture.${Buffer.from(JSON.stringify({ exp: expiry })).toString('base64url')}.fixture`
  const context = Symbol.for('@vercel/request-context')
  const previous = Object.getOwnPropertyDescriptor(globalThis, context)
  Object.defineProperty(globalThis, context, {
    configurable: true, value: { get: () => ({ headers: { 'x-vercel-oidc-token': runtimeToken } }) },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, context, previous)
    else Reflect.deleteProperty(globalThis, context)
  })
  const requests: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, options?: RequestInit) => {
    const req = new Request(input, options)
    requests.push(req.url)
    if (req.url === 'https://oidc.vercel.com/~token') {
      assert.deepEqual(await req.json(), { token: runtimeToken, aud: `https:${fixtureProvider}` })
      return Response.json({ token: 'fixture-google-audience-token', expiry })
    }
    if (req.url === stsUrl) {
      assert.equal(new URLSearchParams(await req.text()).get('subject_token'), 'fixture-google-audience-token')
      return googleStsReply()
    }
    assert.equal(req.url, impersonationUrl)
    return Response.json({ accessToken: 'fixture-final-access', expireTime: new Date(expiry * 1000).toISOString() })
  })
  assert.equal(await createSheetsAccessToken(settings)(signal), 'fixture-final-access')
  assert.deepEqual(requests, ['https://oidc.vercel.com/~token', stsUrl, impersonationUrl])
})

test('in-flight STS request is aborted with the inquiry and cannot trigger impersonation', async () => {
  const controller = new AbortController()
  const started = Promise.withResolvers<void>()
  const transportAborted = Promise.withResolvers<void>()
  let calls = 0
  const getAccess = createSheetsAccessToken(settings, async () => 'fixture-oidc', async (input, options) => {
    calls++
    assert.equal(String(input), stsUrl)
    assert(options?.signal)
    started.resolve()
    try {
      await wait(1000, undefined, { signal: options.signal })
      return googleStsReply()
    } finally {
      if (options.signal.aborted) transportAborted.resolve()
    }
  })
  const result = getAccess(controller.signal)
  await started.promise
  controller.abort()
  await assert.rejects(result, { name: 'AbortError' })
  await transportAborted.promise
  assert.equal(calls, 1)
})
