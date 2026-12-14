import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { appsScriptStore } from '../lib/inquiries/apps-script'
import type { InquiryCommand, Lead } from '../lib/inquiries/submit'

const url = 'https://script.google.com/macros/s/test-deployment/exec'
const secret = 'a'.repeat(64)
const settings = { appsScriptUrl: url, appsScriptSecret: secret }
const redirect = 'https://script.googleusercontent.com/macros/echo?token=fixture'
const signal = new AbortController().signal
const source = readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8')
const lead: Lead = {
  id: 'c0d5df70-aab8-470e-80ec-ec4504a67d16', localTime: '2026-12-14 12:00', savedAt: new Date().toISOString(),
  name: 'Тестови Данни', phone: '0800000000', email: 'customer@example.test', category: 'Пакети', serviceName: 'Чист салон', serviceId: 'interior',
  vehicleLabel: 'Средна · седан или комби', vehicleSize: 'medium', quote: 'от 109 €', priced: true,
}
const submit = { operation: 'submit', inquiry: lead } satisfies InquiryCommand
const receipt = {
  operation: 'receipt', inquiry: { id: lead.id, name: lead.name, phone: lead.phone, email: lead.email, serviceId: lead.serviceId, vehicleSize: lead.vehicleSize },
} satisfies InquiryCommand

function fixture() {
  const rows: string[][] = []
  const sent: { to: string; subject: string; body: string }[] = []
  const state: {
    locked: boolean; quota: number; maxRows: number; appended: number; flushed: number; mailAttempts: number;
    secretReads: number; propertyAccesses: number; cacheReads: number; cacheTime: number; cacheFailure?: boolean;
    beforeWrite?: () => void; beforeMail?: () => void; failMail?: boolean; failStatus?: boolean; failFlush?: boolean;
  } = { locked: false, quota: 100, maxRows: 2, appended: 0, flushed: 0, mailAttempts: 0, secretReads: 0, propertyAccesses: 0, cacheReads: 0, cacheTime: 0 }
  const properties = new Map([
    ['INQUIRY_APPS_SCRIPT_SECRET', secret], ['INQUIRY_SHEET_ID', 'fixture-sheet'],
    ['INQUIRY_NOTIFICATION_RECIPIENTS', 'owner@example.test, admin@example.test,owner@example.test'],
  ])

  function range(row: number, col: number, height = 1, width = 1) {
    const cells = () => Array.from({ length: height }, (_, y) =>
      Array.from({ length: width }, (_, x) => rows[row - 1 + y]?.[col - 1 + x] ?? ''))
    return {
      getValue: () => cells()[0][0],
      getValues: cells,
      setRichTextValues(values: string[][]) {
        assert(state.locked)
        assert.equal(col, 1)
        assert.equal(width, 19)
        assert.equal(properties.get('pending-write:' + values[0][0]), String(row))
        state.beforeWrite?.()
        state.appended++
        rows[row - 1] = Array.from(values[0])
      },
      setValue(value: string) {
        assert(state.locked)
        assert([11, 19].includes(col))
        if (state.failStatus) throw new Error('status fixture')
        rows[row - 1][col - 1] = value
      },
      createTextFinder(value: string) {
        const matches = () => cells().flatMap(([cell], i) => cell.toLowerCase() === value.toLowerCase()
          ? [{ getRow: () => row + i }] : [])
        return {
          matchEntireCell: (enabled: boolean) => {
            assert.equal(enabled, true)
            return { matchCase: () => ({ findNext: () => matches()[0], findAll: matches }) }
          },
        }
      },
    }
  }

  type Script = {
    invoke: (body: { postData: { type: string; contents: string } }) => { body: string }
    headers: string[]
  }
  const cache = new Map<string, { value: string; expiresAt: number }>()
  const script = runInNewContext(source + '\n;({ invoke: doPost, headers: [...LEAD_HEADERS, "", ...CUSTOMER_HEADERS] });', {
    CacheService: { getScriptCache: () => ({
      get: (key: string) => {
        state.cacheReads++
        if (state.cacheFailure) throw new Error('cache fixture')
        const entry = cache.get(key)
        return entry && entry.expiresAt > state.cacheTime ? entry.value : null
      },
      put: (key: string, value: string, seconds: number) => {
        if (state.cacheFailure) throw new Error('cache fixture')
        cache.set(key, { value, expiresAt: state.cacheTime + seconds })
      },
    }) },
    PropertiesService: { getScriptProperties: () => {
      state.propertyAccesses++
      return {
        getProperty: (key: string) => {
          if (key === 'INQUIRY_APPS_SCRIPT_SECRET') state.secretReads++
          return properties.get(key) ?? null
        },
        getProperties: () => Object.fromEntries(properties),
        setProperty: (key: string, value: string) => { properties.set(key, value) },
        deleteProperty: (key: string) => { properties.delete(key) },
      }
    } },
    Utilities: { Charset: { UTF_8: 'UTF-8' }, computeHmacSha256Signature: (value: string, key: string) =>
      Array.from(createHmac('sha256', key).update(value).digest(), byte => byte > 127 ? byte - 256 : byte) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (body: string) => ({ setMimeType: () => ({ body }) }) },
    LockService: { getScriptLock: () => ({
      tryLock: () => {
        if (state.locked) return false
        state.locked = true
        return true
      },
      releaseLock: () => { state.locked = false },
    }) },
    SpreadsheetApp: {
      openById: (id: string) => {
        assert.equal(id, 'fixture-sheet')
        return { getSheetByName: (name: string) => {
          assert.equal(name, 'Запитвания')
          return {
            getRange: range, getMaxColumns: () => 26, getLastRow: () => rows.length, getMaxRows: () => state.maxRows,
            insertRowsAfter: (_after: number, count: number) => { state.maxRows += count },
          }
        } }
      },
      flush() {
        assert(state.locked)
        if (state.failFlush) throw new Error('flush fixture')
        state.flushed++
      },
      newRichTextValue: () => ({ setText: (value: string) => ({ build: () => value }) }),
    },
    MailApp: { getRemainingDailyQuota: () => state.quota, sendEmail: (message: typeof sent[number]) => {
      assert(!state.locked)
      assert(state.flushed > 0)
      state.mailAttempts++
      state.beforeMail?.()
      if (state.failMail) throw new Error('MailApp fixture')
      sent.push(message)
    } },
    console: { error: () => {} },
  }) as Script

  rows.push(Array.from(script.headers))
  function scriptFetch(contents: string) {
    return script.invoke({ postData: { type: 'application/json', contents } }).body
  }

  const store = appsScriptStore(settings, async (input, options) => {
    assert.equal(input, url)
    assert.equal(options?.method, 'POST')
    assert.equal(options?.redirect, 'manual')
    return new Response(scriptFetch(String(options?.body)), { headers: { 'Content-Type': 'application/json' } })
  })

  return { rows, sent, state, properties, scriptFetch, store }
}

test('customer confirmation follows verified storage, preserves studio mail and is not repeated by receipts or replay', async () => {
  const { rows, sent, store, state, properties } = fixture()
  let inFlightReceipt: ReturnType<typeof store> | undefined
  let replayDuringMail: ReturnType<typeof store> | undefined
  let concurrentSubmit: ReturnType<typeof store> | undefined
  state.beforeWrite = () => { concurrentSubmit = store(submit, signal) }
  state.beforeMail = () => {
    inFlightReceipt = store(receipt, signal)
    replayDuringMail = store(submit, signal)
  }
  assert.equal(await store({ ...submit, inquiry: { ...lead, to: 'visitor@example.test' } as Lead }, signal), 'created')
  assert.equal(await concurrentSubmit, 'unavailable')
  assert.equal(await inFlightReceipt, 'accepted')
  assert.equal(await replayDuringMail, 'accepted')
  assert.equal(await store(submit, signal), 'accepted')
  assert.equal(await store(receipt, signal), 'accepted')
  assert.equal(await store({ ...receipt, inquiry: { ...receipt.inquiry, phone: '+12025550123' } }, signal), 'conflict')
  assert.equal(state.appended, 1)
  assert.equal(properties.has('pending-write:' + lead.id), false)
  assert.deepEqual(rows[1], [
    lead.id, lead.localTime, lead.name, '0800000000', 'Пакети', 'Чист салон', lead.vehicleLabel, 'от 109 €',
    'Ново', '', 'Прието за изпращане', '', lead.savedAt, 'interior', 'medium', 'от 109 €', '', lead.email, 'Прието за изпращане',
  ])
  assert.equal(sent.length, 2)
  assert.equal(sent[0].to, 'owner@example.test,admin@example.test')
  assert.match(sent[0].body, /0800000000/)
  assert.equal(sent[1].to, lead.email)
  assert(sent[1].body.includes(lead.name) && sent[1].body.includes(lead.serviceName))
  assert.match(sent[1].body, /Час ще бъде уговорен отделно/)
  assert.equal(await store({ ...receipt, inquiry: { ...receipt.inquiry, email: 'different@example.test' } }, signal), 'conflict')
  assert.equal(await store({ ...receipt, inquiry: { ...receipt.inquiry, email: undefined } }, signal), 'conflict')
})

test('quota, MailApp exceptions and status write failures preserve the lead and never reattempt email', async () => {
  for (const [failure, status, attempts] of [
    [{ quota: 1 }, 'Лимит на MailApp', 0],
    [{ failMail: true }, 'Грешка в MailApp · за проверка', 2],
    [{ failStatus: true }, 'За проверка', 2],
  ] as const) {
    const { state, rows, store } = fixture()
    Object.assign(state, failure)
    assert.equal(await store(submit, signal), 'created')
    assert.equal(await store(receipt, signal), 'accepted')
    assert.equal(await store(submit, signal), 'accepted')
    assert.equal(rows[1][10], status)
    assert.equal(rows[1][11], '')
    assert.equal(state.appended, 1)
    assert.equal(state.mailAttempts, attempts)
  }
})

test('an ambiguous write reserves the ID and an eventual read-back confirms it without sending again', async () => {
  const { store, rows, properties, state } = fixture()
  state.failFlush = true
  assert.equal(await store(submit, signal), 'pending')
  const persisted = rows.pop()!
  assert.equal(properties.has('pending-write:' + lead.id), true)
  assert.equal(await store(submit, signal), 'pending')
  assert.equal(await store(receipt, signal), 'pending')
  state.failFlush = false
  const anotherLead = { ...lead, id: 'c7234382-85de-478b-909f-b13bedd97f1f', email: 'other@example.test' }
  assert.equal(await store({ operation: 'submit', inquiry: anotherLead }, signal), 'created')
  assert.equal(rows[2][0], anotherLead.id)
  rows[1] = persisted

  assert.equal(await store(receipt, signal), 'accepted')
  assert.equal(await store(submit, signal), 'accepted')
  assert.equal(state.appended, 2)
  assert.equal(state.mailAttempts, 2)
})

test('legacy aligned and shifted rows still support receipts without customer email', async () => {
  const { store, rows, state } = fixture()
  assert.equal(await store(receipt, signal), 'pending')
  const originalReceipt = { ...receipt, inquiry: { ...receipt.inquiry, email: undefined } }
  rows.push([lead.id, lead.localTime, lead.name, lead.phone, lead.category, lead.serviceName,
    lead.vehicleLabel, lead.quote, 'Свързан', '', '', '', lead.savedAt, lead.serviceId, 'medium', lead.quote])
  assert.equal(await store(originalReceipt, signal), 'accepted')
  rows.pop()
  rows.push(['', lead.id.toUpperCase(), lead.localTime, lead.name, lead.phone, lead.category, lead.serviceName,
    lead.vehicleLabel, lead.quote, 'Свързан', 'Бележка', 'Исторически статус', 'исторически-id', lead.savedAt,
    lead.serviceId, 'medium', lead.quote])
  assert.equal(await store(originalReceipt, signal), 'accepted')
  assert.equal(await store(submit, signal), 'accepted')
  assert.equal(state.appended, 0)
  assert.equal(state.mailAttempts, 0)
  rows[0][0] = 'incorrect'
  assert.equal(await store(submit, signal), 'unavailable')
})

test('malformed and expired envelopes bypass properties and cache', () => {
  const { scriptFetch, state } = fixture()
  for (const body of [
    '{bad',
    JSON.stringify({ issuedAt: Date.now() - 310000, payload: JSON.stringify(submit), signature: '0'.repeat(64) }),
    JSON.stringify({ issuedAt: Date.now(), payload: '{bad', signature: '0'.repeat(64) }),
    JSON.stringify({ issuedAt: Date.now(), payload: JSON.stringify(submit), signature: 'invalid' }),
  ]) assert.deepEqual(JSON.parse(scriptFetch(body)), { status: 'unauthorized' })
  assert.equal(state.propertyAccesses, 0)
  assert.equal(state.cacheReads, 0)
})

test('verification cache expires after one minute and falls back when unavailable', async () => {
  const { store, scriptFetch, properties, state } = fixture()
  assert.equal(await store(submit, signal), 'created')
  properties.set('INQUIRY_APPS_SCRIPT_SECRET', 'b'.repeat(64))
  state.cacheTime = 59
  assert.equal(await store(receipt, signal), 'accepted')
  assert.equal(state.secretReads, 1)
  state.cacheTime = 60
  assert.equal(await store(receipt, signal), 'unavailable')
  assert.equal(state.secretReads, 2)
  state.cacheFailure = true
  const issuedAt = Date.now()
  const payload = JSON.stringify(receipt)
  const signature = createHmac('sha256', 'b'.repeat(64)).update(`docdetail-inquiry-v1\n${issuedAt}\n${payload}`).digest('hex')
  assert.equal(JSON.parse(scriptFetch(JSON.stringify({ issuedAt, payload, signature }))).status, 'accepted')
  assert.equal(state.secretReads, 3)
})

test('forged, tampered and expired envelopes never touch the lead sheet', async () => {
  const { store, scriptFetch, state } = fixture()
  const payload = JSON.stringify(submit)
  const issuedAt = Date.now()
  const sign = (time: number) => createHmac('sha256', secret)
    .update(`docdetail-inquiry-v1\n${time}\n${payload}`).digest('hex')
  for (const envelope of [
    { issuedAt, payload, signature: '0'.repeat(64) },
    { issuedAt, payload: payload.replace('109', '1'), signature: sign(issuedAt) },
    { issuedAt: issuedAt - 310000, payload, signature: sign(issuedAt - 310000) },
  ]) assert.deepEqual(JSON.parse(scriptFetch(JSON.stringify(envelope))), { status: 'unauthorized' })
  assert.equal(await store(submit, signal), 'created')
  assert.equal(state.appended, 1)
})

test('adapter follows only the Google content redirect as a bodyless GET and rejects inconclusive responses', async () => {
  let calls = 0
  const store = appsScriptStore(settings, async (input, options) => {
    if (++calls === 1) {
      assert.equal(input, url)
      assert.equal(options?.method, 'POST')
      assert.equal(options?.redirect, 'manual')
      return Response.redirect(redirect, 302)
    }
    assert.equal(String(input), redirect)
    assert.equal(options?.method, 'GET')
    assert.equal(options?.body, undefined)
    assert.equal(options?.headers, undefined)
    assert.equal(options?.redirect, 'error')
    return Response.json({ status: 'accepted', id: lead.id })
  })
  assert.equal(await store(receipt, signal), 'accepted')
  assert.equal(calls, 2)
  for (const response of [
    Response.redirect('https://script.googleusercontent.com.example.test/steal', 302),
    Response.redirect(redirect, 307),
    Response.json({ status: 'accepted', id: 'c7234382-85de-478b-909f-b13bedd97f1f' }),
    Response.json({ status: 'created', id: lead.id }),
    new Response('<html>sign in</html>'),
  ]) {
    let calls = 0
    const store = appsScriptStore(settings, async () => { calls++; return response })
    assert.equal(await store(receipt, signal), 'pending')
    assert.equal(calls, 1)
  }
  const unavailable = appsScriptStore(settings, async () => { throw new Error('network fixture') })
  assert.equal(await unavailable(submit, signal), 'pending')
})

test('customer confirmation cooldown preserves new inquiries and the studio notification', async () => {
  const { store, rows, sent } = fixture()
  assert.equal(await store(submit, signal), 'created')
  const another = { ...lead, id: 'c7234382-85de-478b-909f-b13bedd97f1f', email: 'Customer@example.test' }
  assert.equal(await store({ operation: 'submit', inquiry: another }, signal), 'created')
  assert.equal(rows[2][18], 'Пропуснато · скорошно потвърждение')
  assert.equal(sent.length, 3)
  assert.equal(sent[2].to, 'owner@example.test,admin@example.test')
})

test('customer confirmation failure and quota reserve leave storage and studio mail successful', async () => {
  for (const mode of ['failure', 'quota']) {
    const { store, rows, state, sent } = fixture()
    if (mode === 'quota') state.quota = 10
    else state.beforeMail = () => { state.failMail = state.mailAttempts === 2 }
    assert.equal(await store(submit, signal), 'created')
    assert.equal(await store(receipt, signal), 'accepted')
    assert.equal(await store(submit, signal), 'accepted')
    assert.equal(rows[1][10], 'Прието за изпращане')
    assert.equal(rows[1][18], mode === 'quota' ? 'Лимит на MailApp' : 'Грешка в MailApp · за проверка')
    assert.equal(sent.length, 1)
    assert.equal(state.mailAttempts, mode === 'quota' ? 1 : 2)
  }
})

test('signed customer email with header injection and missing migration headers prevent new writes', async () => {
  const { rows, state, store } = fixture()
  for (const email of ['a@example.test,b@example.test', 'a@example.test\r\nCc: b@example.test']) {
    assert.equal(await store({ operation: 'submit', inquiry: { ...lead, email } }, signal), 'unavailable')
  }
  rows[0][18] = 'wrong header'
  assert.equal(await store(submit, signal), 'unavailable')
  assert.equal(state.appended, 0)
  assert.equal(state.mailAttempts, 0)
})

test('Apps Script Google access denials are retryable without implying a pending write', async (t) => {
  const log = t.mock.method(console, 'error', () => {})
  for (const response of [
    new Response('<html>Google sign-in required</html>', { status: 401 }),
    new Response('<html>Google access denied</html>', { status: 403 }),
    Response.redirect('https://accounts.google.com/ServiceLogin', 302),
  ]) {
    let calls = 0
    const store = appsScriptStore(settings, async () => { calls++; return response })
    assert.equal(await store(submit, signal), 'unavailable')
    assert.equal(calls, 1)
  }

  let calls = 0
  const store = appsScriptStore(settings, async () => ++calls === 1
    ? Response.redirect(redirect, 302)
    : new Response('<html>Response unavailable</html>', { status: 401 }))
  assert.equal(await store(submit, signal), 'pending')
  assert.equal(calls, 2)
  assert.equal(log.mock.callCount(), 3)
})
