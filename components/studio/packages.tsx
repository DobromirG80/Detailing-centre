'use client'

import Image from 'next/image'
import { Check, Clock3, Info } from 'lucide-react'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { priceAmount, startingPrice } from '@/data/studio'
import { catalogPriceNote, studio } from '@/config/site'
import { activePackages, type ActiveSection } from '@/config/sections'
import { SectionHeading } from './brand'
import { InquiryLink, useInquiry } from './inquiry-context'
import { VehicleSizeOptions } from './vehicle-size-options'

export function Packages({ section }: { section: ActiveSection }) {
  const { size } = useInquiry()
  const imageSizes = activePackages.length === 1 ? '95vw'
    : `(max-width: 639px) 95vw, ${activePackages.length === 2 ? '48vw' : '31vw'}`
  return (
    <section id={section.anchor} className="page-section packages-section" aria-labelledby={section.headingId}>
      <div className="wrap">
        <div className="package-topline">
          <SectionHeading section={section} />
          <VehicleSizeOptions prefix="size" />
        </div>
        <div className="package-grid">
          {activePackages.map((pack, i) => {
            const included = activePackages.find((entry) => entry.id === pack.includesPackage)
            return (
              <article key={pack.id} aria-labelledby={`package-${pack.id}`}>
                <Card className="package-card" data-featured={pack.featured === true}>
                  <div className="package-photo image-frame">
                    <Image src={pack.image} alt={pack.alt} fill sizes={imageSizes} className="object-cover" />
                    <span className="photo-number" aria-hidden="true">0{i + 1}</span>
                    <Badge variant={pack.featured === true ? 'default' : 'secondary'} className="category-label">{pack.category}</Badge>
                  </div>
                  <CardHeader className="package-card-heading">
                    <CardTitle><h3 id={`package-${pack.id}`}>{pack.name}</h3></CardTitle>
                    <CardDescription className="package-meta">
                      <span className="package-price" id={`price-${pack.id}`}>{studio.pricePrefix} <strong>{priceAmount(pack.prices[size])}</strong></span>
                      <span className="package-duration"><Clock3 aria-hidden="true" />{pack.duration}</span>
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="package-content">
                    <ul>{included && <li><Check aria-hidden="true" /><span>Всичко от „{included.name}“</span></li>}{pack.includes.map((line) => <li key={line}><Check aria-hidden="true" /><span>{line}</span></li>)}</ul>
                    <p className="exclusion">{pack.exclusion}</p>
                  </CardContent>
                  <CardFooter className="package-footer"><InquiryLink choiceId={pack.id} choiceName={pack.name} outline={!pack.featured} /></CardFooter>
                </Card>
              </article>
            )
          })}
        </div>
        <p className="price-note"><Info aria-hidden="true" /><span>{catalogPriceNote}</span></p>
        <p className="sr-only" aria-live="polite" aria-atomic="true">{studio.accessibility.updatedPrices}: {activePackages.map((pack) => `${pack.name}: ${startingPrice(pack.prices[size])}`).join('. ')}.</p>
      </div>
    </section>
  )
}
