import Image from 'next/image'
import { ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { studio } from '@/config/site'
import { activeGuarantee, activeOwner, type ActiveSection } from '@/config/sections'
import { SectionHeading } from './brand'

export function AboutStudio({ section }: { section: ActiveSection }) {
  const owner = activeOwner
  const guarantee = activeGuarantee
  return (
    <section id={section.anchor} className="page-section" aria-labelledby={section.headingId}>
      <div className="wrap"><SectionHeading section={section} />
        {studio.aboutText?.trim() && <p className="body-copy studio-intro">{studio.aboutText}</p>}
        {(owner || guarantee) && <div className="about-grid">
          {owner && <article className="owner-card">
            <div className="owner-top"><div className="owner-photo"><Image src={owner.image} alt={owner.alt} fill sizes="(max-width: 639px) 150px, 200px" className="object-cover" /></div>
              <div className="owner-intro">{owner.label && <span className="small-label">{owner.label}</span>}<h3>{owner.name}</h3>{owner.age && <p className="owner-age">{owner.age}</p>}</div>
            </div>
            <p className="body-copy">{owner.bio}</p>{owner.quote && <blockquote>{owner.quote}</blockquote>}
          </article>}
          {guarantee && <article className="guarantee-card">
            <div className="guarantee-top"><ShieldCheck aria-hidden="true" />{guarantee.label && <Badge variant="outline">{guarantee.label}</Badge>}</div>
            <p className="small-label">{guarantee.eyebrow}</p><h3>{guarantee.title}</h3>
            <p className="body-copy">{guarantee.text}</p>
          </article>}
        </div>}
      </div>
    </section>
  )
}
