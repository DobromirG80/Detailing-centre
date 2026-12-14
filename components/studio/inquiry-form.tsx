'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { inquiryCopy, inquiryPrivacyPath, studio } from '@/config/site'
import { getQuote } from '@/data/studio'
import { contactLimits, normalizeContact, normalizeInquiryEmail, type ContactField } from '@/lib/inquiries/contact'
import { inquiryMessages, inquiryPath, type InquiryPayload, type InquiryCode } from '@/lib/inquiries/contract'
import { InquiryChallenge } from './inquiry-challenge'
import { inquiryFormHeadingId, useInquiry } from './inquiry-context'
import { InquirySelector } from './inquiry-selector'
import { VehicleSizeOptions } from './vehicle-size-options'

type FormDeployment = { mode: 'demo' | 'unavailable' } | { mode: 'production'; siteKey: string }
type Draft = Omit<InquiryPayload, 'token' | 'website' | 'privacyAcknowledged'> & { email: string }
type Feedback = 'idle' | 'demo-success' | 'demo-error' | InquiryCode

async function sendInquiry(draft: Draft, token: string, website: string, receipt: boolean): Promise<InquiryCode> {
  try {
    const response = await fetch(receipt ? `${inquiryPath}?receipt=1` : inquiryPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...draft, token, website, privacyAcknowledged: receipt ? undefined : true }),
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(23000),
    })
    const body = await response.json()
    if ([200, 201].includes(response.status) && body.code === 'accepted' && body.id === draft.id) return 'accepted'
    if (response.status === 409 && body.code === 'conflict') return 'conflict'
    if (response.status === 503 && body.code === 'unavailable') return 'unavailable'
    if (response.status === 429 && body.code === 'rate_limited') return 'rate_limited'
    if (response.status === 403 && (body.code === 'challenge' || body.code === 'forbidden')) return body.code
    if (response.status === 400 && (body.code === 'invalid' || body.code === 'malformed')) return body.code
    if (response.status === 413 && body.code === 'too_large') return 'too_large'
    if (response.status === 415 && body.code === 'unsupported') return 'unsupported'
    if (response.status === 404 && body.code === 'disabled') return 'disabled'
  } catch {
    // Network failures and unrecognized replies cannot confirm whether Sheets wrote the row.
  }
  return 'pending'
}

export function InquiryForm({ deployment }: { deployment: FormDeployment }) {
  const { choice, size } = useInquiry()
  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)
  const privacyRef = useRef<HTMLInputElement>(null)
  const [privacyError, setPrivacyError] = useState(false)
  const websiteRef = useRef<HTMLInputElement>(null)
  const inFlight = useRef(false)
  const attempt = useRef<Draft | null>(null)
  const [errors, setErrors] = useState<Partial<Record<ContactField, string>>>({})
  const [feedback, setFeedback] = useState<Feedback>('idle')
  const [reference, setReference] = useState<string>()
  const [receipt, setReceipt] = useState(false)
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const [token, setToken] = useState('')
  const [challengeVersion, setChallengeVersion] = useState(0)
  const demo = deployment.mode === 'demo'
  const unavailable = deployment.mode === 'unavailable'
  const quote = getQuote(choice.id, size)

  useEffect(() => setReady(true), [])

  function clearContact() {
    if (nameRef.current) nameRef.current.value = ''
    if (phoneRef.current) phoneRef.current.value = ''
    if (emailRef.current) emailRef.current.value = ''
    if (privacyRef.current) privacyRef.current.checked = false
  }

  useEffect(() => {
    if (!demo || !busy) return
    const timeout = window.setTimeout(() => {
      if (!studio.inquiry.simulateFailure) clearContact()
      setFeedback(studio.inquiry.simulateFailure ? 'demo-error' : 'demo-success')
      inFlight.current = false
      setBusy(false)
    }, 350)
    return () => window.clearTimeout(timeout)
  }, [demo, busy])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ready || inFlight.current || unavailable || feedback === 'conflict') return

    let draft = attempt.current
    if (!receipt) {
      const next = normalizeContact(nameRef.current?.value ?? '', phoneRef.current?.value ?? '')
      const email = normalizeInquiryEmail(emailRef.current?.value ?? '')
      setErrors({ ...next.errors, ...(!email ? { email: inquiryCopy.emailError } : {}) })
      if (next.errors.name || next.errors.phone || !email) {
        setFeedback('idle')
        const firstInvalid = next.errors.name ? nameRef : next.errors.phone ? phoneRef : emailRef
        firstInvalid.current?.focus()
        return
      }
      if (!privacyRef.current?.checked) {
        setPrivacyError(true)
        setFeedback('idle')
        privacyRef.current?.focus()
        return
      }
      if (!demo && !token) {
        setFeedback('challenge')
        return
      }
      if (!demo) {
        const vehicleSize = choice.package ? size : undefined
        if (!draft || draft.name !== next.name || draft.phone !== next.phone || draft.email !== email
          || draft.serviceId !== choice.id || draft.vehicleSize !== vehicleSize) {
          draft = { id: crypto.randomUUID(), name: next.name, phone: next.phone, email, serviceId: choice.id, vehicleSize }
        }
        attempt.current = draft
      }
    } else if (!token) {
      setFeedback('challenge')
      return
    }

    if (!demo && !draft) return
    inFlight.current = true
    setBusy(true)
    setFeedback('idle')
    if (!draft) return

    const code = await sendInquiry(draft, token, websiteRef.current?.value ?? '', receipt)
    if (code === 'accepted') {
      clearContact()
      attempt.current = null
      setReceipt(false)
    } else if (code === 'pending') {
      setReceipt(true)
    }
    setReference(code === 'accepted' || code === 'pending' || code === 'conflict' ? draft.id : undefined)
    setToken('')
    setChallengeVersion((value) => value + 1)
    setFeedback(code)
    inFlight.current = false
    setBusy(false)
  }

  function clearFeedback(field: ContactField) {
    if (errors[field]) setErrors((previous) => ({ ...previous, [field]: undefined }))
    if (!receipt) {
      setFeedback('idle')
      setReference(undefined)
    }
  }

  const activeMessage = receipt ? 'Проверяваме записа…' : demo ? inquiryCopy.pending : 'Изпращаме запитването…'
  const message = unavailable ? inquiryMessages.unavailable
    : busy ? activeMessage
    : feedback === 'demo-success' ? inquiryCopy.success
    : feedback === 'demo-error' ? inquiryCopy.error
    : feedback === 'idle' ? undefined : inquiryMessages[feedback]
  const notice = demo ? inquiryCopy.demoNotice : unavailable ? inquiryCopy.unavailableNotice : inquiryCopy.privacyNotice

  return (
    <form className="inquiry-form inquiry-card" aria-labelledby={inquiryFormHeadingId} onSubmit={submit}
      noValidate autoComplete="off">
      <div className="inquiry-form-intro">
        <p className="eyebrow"><span className="eyebrow-rule" aria-hidden="true" />{inquiryCopy.eyebrow}</p>
        <h3 id={inquiryFormHeadingId} tabIndex={-1}>{studio.cta}</h3>
        <p>{inquiryCopy.description}</p>
      </div>
      <InquirySelector />
      {choice.package && <div className="inquiry-vehicle"><VehicleSizeOptions prefix="inquiry-size" /></div>}
      <div className="inquiry-contact-fields">
        <div className="inquiry-contact-field">
          <label className="inquiry-label" htmlFor="inquiry-name">{inquiryCopy.name} *</label>
          <Input ref={nameRef} id="inquiry-name" type="text" autoComplete={demo ? 'off' : 'name'}
            required maxLength={contactLimits.name} disabled={busy || unavailable || feedback === 'conflict'} readOnly={receipt} placeholder={inquiryCopy.namePlaceholder}
            aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'inquiry-name-error' : 'inquiry-demo-notice'}
            onChange={() => clearFeedback('name')} />
          {errors.name && <p id="inquiry-name-error" className="inquiry-error" role="alert">{errors.name}</p>}
        </div>
        <div className="inquiry-contact-field">
          <label className="inquiry-label" htmlFor="inquiry-phone">{inquiryCopy.phone} *</label>
          <Input ref={phoneRef} id="inquiry-phone" type="tel" inputMode="tel" autoComplete={demo ? 'off' : 'tel'}
            required maxLength={contactLimits.phone} disabled={busy || unavailable || feedback === 'conflict'} readOnly={receipt} placeholder={inquiryCopy.phonePlaceholder}
            aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'inquiry-phone-error' : 'inquiry-demo-notice'}
            onChange={() => clearFeedback('phone')} />
          {errors.phone && <p id="inquiry-phone-error" className="inquiry-error" role="alert">{errors.phone}</p>}
        </div>
        <div className="inquiry-contact-field inquiry-contact-email">
          <label className="inquiry-label" htmlFor="inquiry-email">{inquiryCopy.email} *</label>
          <Input ref={emailRef} id="inquiry-email" type="email" autoComplete={demo ? 'off' : 'email'}
            required maxLength={contactLimits.email} disabled={busy || unavailable || feedback === 'conflict'} readOnly={receipt} placeholder={inquiryCopy.emailPlaceholder}
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'inquiry-email-error' : 'inquiry-demo-notice'}
            onChange={() => clearFeedback('email')} />
          {errors.email && <p id="inquiry-email-error" className="inquiry-error" role="alert">{errors.email}</p>}
        </div>
      </div>
      <p className="inquiry-estimate" role="status" aria-atomic="true">
        <span>{inquiryCopy.price}</span><strong>{quote.price}</strong>
      </p>
      {deployment.mode === 'production' && (
        <>
          <input ref={websiteRef} name="website" type="text" hidden tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <InquiryChallenge siteKey={deployment.siteKey} version={challengeVersion} onToken={setToken} />
        </>
      )}
      {!receipt && (
        <div className="inquiry-acknowledgment">
          <label>
            <input ref={privacyRef} type="checkbox" required disabled={busy || unavailable || feedback === 'conflict'}
              aria-invalid={privacyError} aria-describedby={privacyError ? 'inquiry-privacy-error' : undefined}
              onChange={() => setPrivacyError(false)} />
            <span>{inquiryCopy.privacyAcknowledgmentStart}{' '}
              <a href={inquiryPrivacyPath}>{inquiryCopy.privacyAcknowledgmentLink}</a>{' '}
              {inquiryCopy.privacyAcknowledgmentEnd}</span>
          </label>
          {privacyError && <p id="inquiry-privacy-error" className="inquiry-error" role="alert">{inquiryCopy.privacyAcknowledgmentError}</p>}
        </div>
      )}
      <Button type="submit" className="request-button inquiry-submit" disabled={!ready || busy || unavailable || feedback === 'conflict' || (!demo && !token)}>
        {receipt ? 'Провери записа' : inquiryCopy.submit}<ArrowUpRight data-icon="inline-end" aria-hidden="true" />
      </Button>
      <div className="inquiry-submission-status" role="status" aria-atomic="true">
        {message && <p className={unavailable || (!busy && feedback !== 'accepted' && feedback !== 'demo-success') ? 'inquiry-error' : undefined}>{message}</p>}
        {receipt && <p>Проверката се отнася до вече изпратените данни. {studio.contact.phone && (
          <a href={`tel:${studio.contact.phone.number}`}>{studio.contact.phone.label}</a>
        )}</p>}
        {(reference || (receipt && attempt.current)) && <p>Номер на запитване <span className="break-all">{reference ?? attempt.current?.id}</span></p>}
      </div>
      <p className="inquiry-privacy" id="inquiry-demo-notice">{notice}<br />
        <a href={inquiryPrivacyPath}>{inquiryCopy.privacy}</a>
      </p>
      <p className="inquiry-no-booking">{inquiryCopy.noBooking}</p>
    </form>
  )
}
