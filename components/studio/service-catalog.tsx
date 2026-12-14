import { Info, Layers } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { servicePrice } from '@/data/studio'
import { studio } from '@/config/site'
import { activeServices, type ActiveSection } from '@/config/sections'
import { catalogIcons } from './catalog-icons'
import { SectionHeading } from './brand'
import { InquiryLink } from './inquiry-context'

export function ServiceCatalog({ section }: { section: ActiveSection }) {
  return (
    <section id={section.anchor} className="page-section section-tinted" aria-labelledby={section.headingId}>
      <div className="wrap split-section">
        <div className="section-introduction">
          <SectionHeading section={section} />
          <p>{studio.serviceIntro}</p>
          <span className="quiet-meta"><Info aria-hidden="true" />{studio.mode === 'demo' ? studio.demoServiceNote : studio.serviceNote}</span>
        </div>
        <Accordion defaultValue={activeServices[0] ? [activeServices[0].id] : []} className="studio-accordion service-accordion">
          {activeServices.map((category) => { const Icon = category.icon ? catalogIcons[category.icon] : Layers; return (
            <AccordionItem key={category.id} value={category.id}>
              <AccordionTrigger><span className="category-title"><Icon aria-hidden="true" />{category.name}</span><span className="service-count">{String(category.services.length).padStart(2, '0')} {studio.accessibility.services}</span></AccordionTrigger>
              <AccordionContent keepMounted>
                <dl className="service-list">{category.services.map((item) => {
                  const details = [item.description, item.note, item.duration].filter(Boolean).join(' · ')
                  return (
                    <div key={item.id}>
                      <dt><InquiryLink inline choiceId={item.id} choiceName={item.name} />{details && <small>{details}</small>}</dt>
                      <dd>{servicePrice(item)}</dd>
                    </div>
                  )
                })}</dl>
              </AccordionContent>
            </AccordionItem>
          ) })}
        </Accordion>
      </div>
    </section>
  )
}
