import Image from 'next/image'
import { ArrowUpRight, Camera, Clock3, Mail, MapPin, Phone } from 'lucide-react'
import type { ActiveSection } from '@/config/sections'
import { inquiryCopy, studio } from '@/config/site'
import { getInquiryDeployment } from '@/lib/inquiries/env'
import { InquiryForm } from './inquiry-form'
import { StudioMap } from './studio-map'

export function ContactSection({ section }: { section: ActiveSection }) {
  const { contact, social, inquiry } = studio
  const location = [studio.city, studio.country].filter(Boolean).join(', ')
  const deployment = getInquiryDeployment()
  const formMode = deployment.mode === 'production'
    ? { mode: deployment.mode, siteKey: deployment.settings.turnstileSiteKey }
    : { mode: deployment.mode }
  const demo = studio.mode === 'demo' ? inquiry.demoContact : undefined
  const hours = contact.hours ?? demo?.hours
  const phoneLabel = contact.phone?.label ?? demo?.phoneLabel
  const showContact = Boolean(phoneLabel || hours?.length)
  const mapEmbedUrl = studio.mode === 'studio' ? contact.mapEmbedUrl : undefined
  const hasPublicLocation = Boolean(contact.address || contact.serviceArea || contact.mapPreview || contact.mapUrl)
  const demoMap = Boolean(demo?.showMap && !hasPublicLocation)
  const mapPreview = contact.mapPreview && (
    <Image src={contact.mapPreview.image} alt={contact.mapPreview.alt} fill sizes="(max-width: 820px) 90vw, 42vw" />
  )
  const links = [
    { href: social.instagram, name: 'Instagram', icon: <Camera aria-hidden="true" /> },
    { href: social.facebook, name: 'Facebook', icon: <span className="inquiry-facebook" aria-hidden="true">f</span> },
    { href: contact.email ? `mailto:${contact.email}` : undefined, name: 'Имейл', icon: <Mail aria-hidden="true" /> },
  ].filter(({ href }) => href)

  return (
    <section id={section.anchor} className="page-section inquiry-section" aria-labelledby={section.headingId}>
      <div className="wrap">
        <p className="eyebrow inquiry-section-label">
          <span className="section-index">{section.number}</span><span className="eyebrow-rule" aria-hidden="true" />{section.eyebrow}
        </p>
        <div className="inquiry-layout">
          <div className="inquiry-intro">
            <h2 id={section.headingId}>{section.title}{' '}<em>{inquiry.headlineAccent}</em></h2>
            <p>{inquiry.introduction}</p>
          </div>
          <InquiryForm deployment={formMode} />
          {(showContact || hasPublicLocation || demoMap || links.length > 0) && (
            <div className="inquiry-details">
              {showContact && (
                <div className="inquiry-card inquiry-contact">
                  {phoneLabel && (contact.phone ? (
                    <a className="inquiry-contact-row" href={`tel:${contact.phone.number}`}>
                      <span className="inquiry-contact-icon"><Phone aria-hidden="true" /></span>
                      <span><small>{contact.name ?? inquiryCopy.contact}</small><strong>{phoneLabel}</strong></span>
                      <ArrowUpRight className="inquiry-contact-arrow" aria-hidden="true" />
                    </a>
                  ) : (
                    <div className="inquiry-contact-row">
                      <span className="inquiry-contact-icon"><Phone aria-hidden="true" /></span>
                      <span><small>{inquiryCopy.contact}</small><strong>{phoneLabel}</strong><small>Примерен телефон</small></span>
                    </div>
                  ))}
                  {Boolean(hours?.length) && (
                    <div className="inquiry-contact-row">
                      <span className="inquiry-contact-icon"><Clock3 aria-hidden="true" /></span>
                      <div><small>{inquiryCopy.hours}{!contact.hours && ' · Пример'}</small>
                        {hours?.map(({ days, time }) => (
                          <p key={`${days}-${time}`}><strong>{days}</strong><small>{time}</small></p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              {(hasPublicLocation || demoMap) && (
                <div className="inquiry-card inquiry-location">
                  <h3><MapPin aria-hidden="true" />{demoMap ? inquiryCopy.demoLocation : contact.address ? inquiryCopy.visit : inquiryCopy.serviceArea}</h3>
                  {contact.address && <p>{contact.address}</p>}
                  {contact.serviceArea && <p>{contact.serviceArea}</p>}
                  {!contact.address && !contact.serviceArea && location && <p>{location}</p>}
                  {mapEmbedUrl ? (
                    <StudioMap src={mapEmbedUrl} title={`${inquiryCopy.mapTitle} — ${studio.name}`}>
                      {mapPreview}
                    </StudioMap>
                  ) : mapPreview && <div className="inquiry-map">{mapPreview}</div>}
                  {demoMap && (
                    <div className="inquiry-map inquiry-demo-map" aria-hidden="true">
                      <span className="inquiry-map-marker"><MapPin/><strong>{studio.name}</strong></span>
                    </div>
                  )}
                  {contact.mapUrl && (
                    <p className="inquiry-map-note">
                      <a className="text-primary underline underline-offset-2" href={contact.mapUrl}>
                        {contact.address ? inquiryCopy.directions : inquiryCopy.areaMap}
                      </a>
                    </p>
                  )}
                </div>
              )}
              {links.length > 0 && (
                <div className="inquiry-social" role="group" aria-label={inquiryCopy.follow}>
                  {links.map(({ href, name, icon }) => (
                    <a key={name} href={href} aria-label={name}>{icon}</a>
                  ))}
                  <span>{inquiryCopy.follow}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
