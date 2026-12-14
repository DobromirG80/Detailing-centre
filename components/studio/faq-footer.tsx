import { ArrowUp } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { inquiryCopy, inquiryPrivacyPath, studio } from '@/config/site'
import { activeFaqs, footerNavigation, type ActiveSection } from '@/config/sections'
import { SectionHeading, Wordmark } from './brand'

export function Faq({ section }: { section: ActiveSection }) {
  return (
    <section className="page-section section-tinted" id={section.anchor} aria-labelledby={section.headingId}>
      <div className="wrap split-section">
        <SectionHeading section={section} />
        <Accordion className="studio-accordion faq-accordion">{activeFaqs.map((faq) => (
          <AccordionItem key={faq.id} value={faq.id}>
            <AccordionTrigger>{faq.q}</AccordionTrigger>
            <AccordionContent keepMounted><p className="body-copy">{faq.a}</p></AccordionContent>
          </AccordionItem>
        ))}</Accordion>
      </div>
    </section>
  )
}

export function StudioFooter() {
  return (
    <footer className="site-footer"><div className="wrap footer-inner">
      <div className="footer-brand"><Wordmark /><p>{studio.footerTagline}</p></div>
      <nav aria-label={studio.accessibility.footerNav}>
        {footerNavigation.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
        <a href={inquiryPrivacyPath}>{inquiryCopy.privacyShort}</a>
      </nav>
      {studio.mode === 'demo' && <span className="demo-site"><span aria-hidden="true" />{studio.demoLabel}</span>}
      <a className="back-top" href="#nachalo" aria-label={studio.accessibility.top}><ArrowUp aria-hidden="true" /></a>
    </div></footer>
  )
}
