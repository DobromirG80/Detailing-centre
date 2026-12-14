import type { Metadata } from 'next'
import { getLocalBusinessData, getSharingImage, indexableHomeUrl } from '@/config/seo'
import { studio } from '@/config/site'
import { InquiryProvider } from '@/components/studio/inquiry-context'
import { StudioHeader } from '@/components/studio/header'
import { Hero } from '@/components/studio/hero'
import { Packages } from '@/components/studio/packages'
import { ServiceCatalog } from '@/components/studio/service-catalog'
import { Materials } from '@/components/studio/materials'
import { ResultsGallery } from '@/components/studio/gallery'
import { AboutStudio } from '@/components/studio/about'
import { Faq, StudioFooter } from '@/components/studio/faq-footer'
import { ContactSection } from '@/components/studio/contact-section'
import { activeSections } from '@/config/sections'

const { seo } = studio
const description = [seo.description ?? studio.description, studio.mode === 'demo' ? seo.demoDescriptionSuffix : undefined].filter(Boolean).join(' ')
const sharingImage = getSharingImage(indexableHomeUrl)
const business = getLocalBusinessData(indexableHomeUrl)

export const metadata: Metadata = {
  title: seo.title,
  description,
  robots: { index: Boolean(indexableHomeUrl), follow: true },
  alternates: indexableHomeUrl ? { canonical: indexableHomeUrl.origin } : undefined,
  openGraph: {
    title: seo.title, description, type: 'website', locale: 'bg_BG', siteName: studio.name,
    url: indexableHomeUrl?.origin,
    images: sharingImage ? [sharingImage] : undefined,
  },
  twitter: {
    title: seo.title,
    description,
    card: sharingImage ? 'summary_large_image' : 'summary',
    images: sharingImage ? [sharingImage] : undefined,
  },
}

const sectionComponents = {
  packages: Packages, services: ServiceCatalog, materials: Materials,
  results: ResultsGallery, about: AboutStudio, faq: Faq, inquiry: ContactSection,
}

export default function Home() {
  return (
    <InquiryProvider>
      <div id="nachalo">
        <StudioHeader />
        <main id="sadarzhanie" tabIndex={-1}>
          {business && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(business).replace(/</g, '\\u003c') }} />}
          <Hero />
          {activeSections.map((section) => {
            const Section = sectionComponents[section.id]
            return <Section key={section.id} section={section} />
          })}
        </main>
        <StudioFooter />
      </div>
    </InquiryProvider>
  )
}
