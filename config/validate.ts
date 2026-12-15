import { faqs, fragrances, materials, results, studio } from './site'
import { defaultVehicleSize, packages, serviceCategories, sizes } from '../data/studio'

function assertConfig(valid: unknown, detail: string): asserts valid {
  if (!valid) throw new Error(`Invalid studio configuration: ${detail}`)
}

function validateIds(ids: readonly string[], label: string) {
  assertConfig(ids.every((id) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)), `${label} IDs must use lowercase letters, digits and hyphens`)
  assertConfig(new Set(ids).size === ids.length, `${label} IDs must be unique`)
}

export function validateStudioConfig() {
  const { contact, hero, logo, seo, social, theme } = studio
  assertConfig(studio.name.trim() && studio.description.trim() && seo.title.trim(),
    'provide a studio name, description and SEO title')
  assertConfig(studio.mode !== 'studio' || studio.city.trim(), 'provide a city for studio mode')
  assertConfig(seo.description === undefined || seo.description.trim(), 'provide a non-empty SEO description or omit it')
  if (seo.siteUrl && URL.canParse(seo.siteUrl)) {
    const url = new URL(seo.siteUrl)
    assertConfig(!url.username && !url.password, 'the public SEO origin must omit credentials')
  }
  assertConfig(hero.photos.length && hero.headline.every((line) => line.trim()), 'provide a hero photo and three headline lines')
  assertConfig(hero.photos.every((photo) => photo.alt.trim()), 'hero photos need descriptive alt text')
  const heroSources = hero.photos.flatMap((photo) => photo.sources ?? [])
  assertConfig(heroSources.every(({ width }) => Number.isSafeInteger(width) && width > 0),
    'hero image sources need positive pixel widths')
  validateIds(hero.photos.map(({ id }) => id), 'Hero photo')
  validateIds(hero.principles.map(({ icon }) => icon), 'Hero principle')
  validateIds(fragrances.map(({ id }) => id), 'Fragrance')
  validateIds(materials.map(({ id }) => id), 'Material')
  validateIds(results.map(({ id }) => id), 'Gallery')
  validateIds(faqs.map(({ id }) => id), 'FAQ')

  const assets = [
    logo, seo.icon, contact.mapPreview?.image, studio.fragrance?.image, studio.owner?.image, studio.privacy.policyPath,
    ...hero.photos.map(({ src }) => src), ...heroSources.map(({ src }) => src), ...materials.map(({ image }) => image),
    ...results.flatMap(({ before, after }) => [before, after]), ...packages.map(({ image }) => image),
  ]
  assertConfig(assets.every((path) => path == null || /^\/(?!\/)[^\s\\?#]+$/.test(path)), 'assets and the policy path must be local site paths')
  for (const url of [contact.mapUrl, contact.mapEmbedUrl, social.instagram, social.facebook]) {
    if (url !== undefined) {
      assertConfig(URL.canParse(url), 'public URLs must be valid absolute URLs')
      const parsed = new URL(url)
      assertConfig(parsed.protocol === 'https:' && !parsed.username && !parsed.password, 'public URLs must use HTTPS and omit credentials')
    }
  }
  if (contact.mapEmbedUrl) {
    const embed = new URL(contact.mapEmbedUrl)
    assertConfig(embed.origin === 'https://www.google.com' && embed.pathname === '/maps/embed'
      && !embed.hash && embed.searchParams.get('pb')?.trim(),
    'use the Google Maps share embed URL from Embed a map')
    assertConfig(contact.mapUrl, 'provide a separate Google Maps link for an embedded map')
  }
  if (contact.mapUrl && (studio.mode === 'studio' || contact.mapEmbedUrl)) {
    const link = new URL(contact.mapUrl)
    const mapsPath = /^\/maps(?:\/|$)/.test(link.pathname) && !/^\/maps\/embed(?:\/|$)/.test(link.pathname)
    const fullLink = link.origin === 'https://www.google.com' && mapsPath
    const mapsHostLink = link.origin === 'https://maps.google.com' && (mapsPath || link.pathname === '/')
    const shortLink = link.origin === 'https://maps.app.goo.gl' && /^\/[\w-]+\/?$/.test(link.pathname)
    const legacyLink = link.origin === 'https://goo.gl' && /^\/maps\/[\w-]+\/?$/.test(link.pathname)
    assertConfig(fullLink || mapsHostLink || shortLink || legacyLink,
      'use a Google Maps place or directions link separate from the embed')
  }
  if (studio.mode === 'studio') {
    if (social.instagram) {
      const link = new URL(social.instagram)
      assertConfig(['https://instagram.com', 'https://www.instagram.com'].includes(link.origin),
        'use an Instagram link on instagram.com')
    }
    if (social.facebook) {
      const link = new URL(social.facebook)
      assertConfig(['https://facebook.com', 'https://www.facebook.com', 'https://m.facebook.com',
        'https://web.facebook.com', 'https://fb.me'].includes(link.origin) && !/^\/l\.php(?:\/|$)/i.test(link.pathname),
        'use a Facebook link on facebook.com or fb.me')
    }
  }
  assertConfig(!contact.phone || (contact.phone.label.trim() && /^\+[1-9]\d{6,14}$/.test(contact.phone.number)), 'use a display label and international phone number')
  assertConfig(!contact.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email), 'use a valid public email address')
  assertConfig(contact.serviceArea === undefined || contact.serviceArea.trim(), 'provide a non-empty public service area or omit it')
  for (const [token, value] of Object.entries(theme)) {
    const format = token === '--radius' ? /^(?:\d*\.)?\d+rem$/ : /^#[\da-f]{6}(?:[\da-f]{2})?$/i
    assertConfig(format.test(value), `invalid theme token ${token}`)
  }

  validateIds(sizes.map(({ id }) => id), 'Vehicle size')
  assertConfig(sizes.some(({ id }) => id === defaultVehicleSize), 'the default vehicle size must exist')
  assertConfig(sizes.every(({ name, kind }) => name.trim() && kind.trim()), 'vehicle sizes need a name and a description')
  validateIds([...serviceCategories.map(({ id }) => id), 'packages'], 'Catalog group')
  const services = serviceCategories.flatMap(({ services }) => services)
  validateIds([...packages.map(({ id }) => id), ...services.map(({ id }) => id), 'unsure'], 'Package and service')
  const validPrice = (price: number) => Number.isFinite(price) && price >= 0
  for (const pack of packages) {
    assertConfig(pack.name.trim() && pack.duration.trim() && sizes.every(({ id }) => validPrice(pack.prices[id])),
      `package ${pack.id} needs a name, duration and price for each vehicle size`)
    assertConfig(pack.includesPackage !== pack.id, `package ${pack.id} cannot include itself`)
  }
  for (const service of services) {
    assertConfig(service.name.trim() && (service.from === undefined || validPrice(service.from)),
      `service ${service.id} needs a name and a valid starting price when supplied`)
    assertConfig(service.from === undefined || !service.quote, `service ${service.id} should use a starting price or quote text`)
  }
}
