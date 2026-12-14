'use client'

import { useEffect, useRef, useState } from 'react'
import Script from 'next/script'
import { turnstileAction } from '@/lib/inquiries/contact'

interface Turnstile {
  render: (container: HTMLElement, options: {
    sitekey: string
    action: string
    callback: (token: string) => void
    'error-callback': () => void
    'expired-callback': () => void
    'timeout-callback': () => void
    language: string
    size: 'compact'
  }) => string
  reset: (id: string) => void
  remove: (id: string) => void
}

declare global {
  interface Window { turnstile?: Turnstile }
}

export function InquiryChallenge({ siteKey, version, onToken }: {
  siteKey: string
  version: number
  onToken: (token: string) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const widget = useRef<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const api = window.turnstile
    if (!loaded || !container.current) return
    if (!api) {
      setFailed(true)
      return
    }
    const invalidate = () => onToken('')
    const handleError = () => {
      invalidate()
      setFailed(true)
    }
    try {
      const id = api.render(container.current, {
        sitekey: siteKey, action: turnstileAction, language: 'bg', size: 'compact',
        callback: (token) => { setFailed(false); onToken(token) },
        'error-callback': handleError, 'expired-callback': invalidate, 'timeout-callback': invalidate,
      })
      widget.current = id
      return () => {
        widget.current = null
        api.remove(id)
      }
    } catch {
      handleError()
    }
  }, [loaded, siteKey, onToken])

  useEffect(() => {
    if (version && widget.current !== null) window.turnstile?.reset(widget.current)
  }, [version])

  return (
    <div className="inquiry-challenge">
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setLoaded(true)} onError={() => setFailed(true)} />
      <div ref={container} />
      {failed && <p className="inquiry-error" role="status">Проверката срещу спам е недостъпна. Презареди страницата или се свържи със студиото.</p>}
    </div>
  )
}
