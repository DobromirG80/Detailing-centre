'use client'

import Image from 'next/image'
import { useState } from 'react'
import { MoveHorizontal } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { studio, type GalleryResult } from '@/config/site'
import { activeResults, type ActiveSection } from '@/config/sections'
import { SectionHeading } from './brand'

function Comparison({ result }: { result: GalleryResult }) {
  const [position, setPosition] = useState(50)
  return (
    <div className="comparison">
      <Image src={result.after} alt={result.afterAlt} fill sizes="(max-width: 639px) 95vw, 47vw" className="object-cover" />
      <div className="comparison-before" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
        <Image src={result.before} alt={result.beforeAlt} fill sizes="(max-width: 639px) 95vw, 47vw" className="object-cover" />
      </div>
      <div className="comparison-line" style={{ left: `${position}%` }} aria-hidden="true">
        <span>
          {result.handle === 'brush' ? (
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <g transform="rotate(35 12 12)">
                <path d="M8 9 6.8 3.7Q12 .7 17.2 3.7L16 9ZM10 3.1l.5 4M14 3.1l-.5 4M8 9l1.4 3h5.2L16 9" />
                <path d="m10.6 12-.3 8.3a1.7 1.7 0 0 0 3.4 0l-.3-8.3" />
              </g>
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1b1b1b" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M4 14V9a4 4 0 0 1 4-4h2a3.5 3.5 0 0 1 3.2 2H21a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-7a2 2 0 0 0-2 2v2H4Z" />
              <path d="M6.5 14v2.3m3-2.3v2.3" />
              <ellipse cx="8" cy="18.5" rx="5.5" ry="2.2" />
            </svg>
          )}
        </span>
      </div>
      {result.demoOnly && <Badge className="demo-photo-label" variant="secondary">{studio.visualization}</Badge>}
      <div className="comparison-labels"><span>{studio.before}</span><span>{studio.after}</span></div>
      <input className="comparison-slider" type="range" min="0" max="100" step="1" value={position} onChange={(event) => setPosition(Number(event.target.value))}
        aria-label={`${studio.accessibility.compare}: ${result.car}`} aria-valuetext={`${position}% ${studio.accessibility.beforePortion}`} />
    </div>
  )
}

export function ResultsGallery({ section }: { section: ActiveSection }) {
  return (
    <section id={section.anchor} className="page-section section-tinted" aria-labelledby={section.headingId}>
      <div className="wrap">
        <div className="section-topline"><SectionHeading section={section} /><p className="quiet-meta"><MoveHorizontal aria-hidden="true" />{studio.resultHint}</p></div>
        <div className="results-grid">{activeResults.map((result) => (
          <article key={result.id} className="result-card">
            <Comparison result={result} />
            <div className="result-body">
              <p className="result-service">{result.service}</p><h3>{result.car}</h3>
              <p className="body-copy">{result.description}</p>
              {result.testimonial && <blockquote><p>{result.testimonial.quote}</p><footer><strong>{result.testimonial.author}</strong>{result.testimonial.demoOnly && <span> · {studio.fictionalReview}</span>}</footer></blockquote>}
            </div>
          </article>
        ))}</div>
      </div>
    </section>
  )
}
