import Image from 'next/image'
import { studio } from '@/config/site'
import type { ActiveSection } from '@/config/sections'

export function StudioMark() {
  return (
    <svg className="studio-mark" viewBox="0 0 43 32" fill="currentColor" aria-hidden="true">
      <path d="M1 28 13 5h8L9 28H1Zm13 0L26 5h8L22 28h-8Zm13 0 8-15h8l-8 15h-8Z" />
    </svg>
  )
}

export function Wordmark() {
  const fullBrand = [studio.name, studio.signature].filter(Boolean).join(' ')
  return (
    <a href="#nachalo" className="wordmark" aria-label={`${fullBrand} — начало`}>
      {studio.logo ? <Image className="studio-mark studio-logo" src={studio.logo} width={41} height={34} alt="" unoptimized /> : <StudioMark />}
      <span className="brand-letters"><strong>{studio.name}</strong>{' '}<span>{studio.signature}</span></span>
    </a>
  )
}

export function SectionHeading({ section }: { section: ActiveSection }) {
  return (
    <div className="section-heading">
      <p className="eyebrow"><span className="section-index">{section.number}</span><span className="eyebrow-rule" aria-hidden="true" />{section.eyebrow}</p>
      <h2 id={section.headingId}>{section.title}</h2>
    </div>
  )
}
