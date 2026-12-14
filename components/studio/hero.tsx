'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight, ClipboardCheck, Hand, MapPin, ScanLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { studio } from '@/config/site'
import { InquiryLink } from './inquiry-context'

const principleIcons = { handwork: Hand, inspection: ScanLine, quote: ClipboardCheck }
const heroSizes = '(max-width: 639px) 100vw, 67.5vw'

export function Hero() {
  const [index, setIndex] = useState(0)
  const { photos, headline } = studio.hero
  const location = [studio.city, studio.country].filter(Boolean).join(', ')
  const photo = photos[index]
  const srcSet = photo.sources?.map(({ src, width }) => `${src} ${width}w`).join(', ') || undefined
  function changePhoto(direction: number) { setIndex((current) => (current + direction + photos.length) % photos.length) }
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <div className="hero-kicker"><span className="eyebrow-rule" aria-hidden="true" />{studio.hero.eyebrow}</div>
            <h1 id="hero-title"><span>{headline[0]} </span><span>{headline[1]} </span><em>{headline[2]}</em></h1>
            <p className="hero-description">{studio.description}</p>
            <InquiryLink className="hero-request" />
          </div>
        </div>
        <figure className="hero-visual">
          <picture key={photo.id}>
            {srcSet && <source srcSet={srcSet} sizes={heroSizes} />}
            <img src={photo.src} alt={photo.alt} loading={index === 0 && srcSet ? 'lazy' : undefined}
              fetchPriority={index === 0 ? 'high' : undefined}
              decoding="async" className="hero-photo" />
          </picture>
          <div className="hero-image-shade" aria-hidden="true" />
          <figcaption className="photo-controls">
            <span className="photo-counter">
              <span className="sr-only">{`${studio.accessibility.photo} ${index + 1} ${studio.accessibility.of} ${photos.length}`}</span>
              <span aria-hidden="true" className="contents"><b>{String(index + 1).padStart(2, '0')}</b><span>/</span>{String(photos.length).padStart(2, '0')}</span>
            </span>
            <span className="photo-caption" aria-live="polite">{photo.title}</span>
            {photos.length > 1 && <span className="photo-arrows">
              <Button type="button" variant="ghost" size="icon" aria-label={studio.accessibility.previous} onClick={() => changePhoto(-1)}><ChevronLeft aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="icon" aria-label={studio.accessibility.next} onClick={() => changePhoto(1)}><ChevronRight aria-hidden="true" /></Button>
            </span>}
          </figcaption>
        </figure>
      </section>
      <div className="workshop-strip"><div className="wrap strip-inner">
        {location && <span className="strip-location"><MapPin aria-hidden="true" />{location}</span>}
        <div className="principles">{studio.hero.principles.map(({ icon, text }) => { const Icon = principleIcons[icon]; return <span key={icon}><Icon aria-hidden="true" />{text}</span> })}</div>
      </div></div>
    </>
  )
}
