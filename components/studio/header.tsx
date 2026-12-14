'use client'

import { useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { studio } from '@/config/site'
import { headerNavigation } from '@/config/sections'
import { Wordmark } from './brand'
import { InquiryLink } from './inquiry-context'

export function StudioHeader() {
  const [expanded, setExpanded] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)

  return (
    <header className="site-header" onKeyDown={(event) => {
      if (event.key === 'Escape' && expanded) { setExpanded(false); toggleRef.current?.focus() }
    }}>
      <a className="skip-link" href="#sadarzhanie">{studio.accessibility.skip}</a>
      <div className="wrap header-inner">
        <Wordmark />
        {headerNavigation.length > 0 && <nav aria-label={studio.accessibility.mainNav} className="desktop-nav">
          {headerNavigation.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
        </nav>}
        <div className="header-actions">
          <InquiryLink compact className="header-request" />
        </div>
        <Button ref={toggleRef} type="button" className="menu-toggle" variant="ghost" size="icon-lg" aria-label={expanded ? studio.accessibility.closeMenu : studio.accessibility.menu} aria-expanded={expanded} aria-controls="mobile-navigation" onClick={() => setExpanded(!expanded)}>
          {expanded ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </Button>
      </div>
      {expanded && <nav id="mobile-navigation" className="mobile-nav" aria-label={studio.accessibility.mainNav}>
        {headerNavigation.map((item) => <a key={item.href} href={item.href} onClick={() => setExpanded(false)}>{item.label}</a>)}
        <InquiryLink compact className="mobile-inquiry-link" onNavigate={() => setExpanded(false)} />
      </nav>}
    </header>
  )
}
