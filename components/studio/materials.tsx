import Image from 'next/image'
import { Badge } from '@/components/ui/badge'
import { fragrances } from '@/config/site'
import { activeFragrance, activeMaterials, type ActiveSection } from '@/config/sections'
import { SectionHeading } from './brand'

export function Materials({ section }: { section: ActiveSection }) {
  return (
    <section id={section.anchor} className="page-section" aria-labelledby={section.headingId}>
      <div className="wrap">
        <SectionHeading section={section} />
        {activeMaterials.length > 0 && <div className="materials-grid">{activeMaterials.map((item, index) => (
          <article key={item.id} className="material-card">
            <div className="material-photo image-frame"><Image src={item.image} alt={item.alt} fill sizes="(max-width: 579px) 95vw, (max-width: 859px) 45vw, 24vw" className="object-cover" /><span className="photo-number" aria-hidden="true">0{index + 1}</span></div>
            <div className="material-text"><h3>{item.name}</h3><p>{item.text}</p></div>
          </article>
        ))}</div>}
        {activeFragrance && <div className="fragrance-strip">
          <div className="fragrance-photo"><Image src={activeFragrance.image} alt={activeFragrance.alt} fill sizes="(max-width: 579px) 90vw, 25vw" className="object-cover" /></div>
          <div className="fragrance-content">
            <div className="fragrance-heading"><h3>{activeFragrance.title}</h3><Badge variant="outline">{activeFragrance.label}</Badge></div>
            <ul className="fragrance-list">{fragrances.map(({ id, label }) => <li key={id}>{label}</li>)}</ul>
          </div>
        </div>}
      </div>
    </section>
  )
}
