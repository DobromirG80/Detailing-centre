import 'server-only'
import { statSync } from 'node:fs'
import { join } from 'node:path'
import { studio, type StudioConfig } from './site'

export function getIndexableHomeUrl(
  site: StudioConfig = studio,
  env: Record<string, string | undefined> = process.env,
): URL | undefined {
  const { seo, contact } = site
  if (site.mode !== 'studio' || seo.index !== true
    || env.VERCEL !== '1' || env.VERCEL_ENV !== 'production' || env.VERCEL_TARGET_ENV !== 'production') return

  if (!site.name.trim() || !site.city.trim() || !site.country.trim()
    || !(contact.address?.trim() || contact.serviceArea?.trim())
    || !(contact.phone?.number || contact.email?.trim())) return

  if (!seo.siteUrl || !URL.canParse(seo.siteUrl)) return
  const url = new URL(seo.siteUrl)
  // Match Vercel's production domain, independent of the incoming request and inquiry mode.
  if (url.protocol !== 'https:' || url.host !== env.VERCEL_PROJECT_PRODUCTION_URL
    || (seo.siteUrl !== url.origin && seo.siteUrl !== `${url.origin}/`)) return

  return url
}

export const indexableHomeUrl = getIndexableHomeUrl()

export function getSharingImage(homeUrl: URL | undefined, image = studio.seo.openGraphImage) {
  if (!homeUrl || !image || !/^\/(?!\/)[^\s\\?#]+$/.test(image.image) || !image.alt.trim()
    || ![image.width, image.height].every((dimension) => Number.isSafeInteger(dimension) && dimension > 0)) return

  const url = new URL(image.image, homeUrl)
  try {
    const assetPath = decodeURI(url.pathname)
    if (/[\\\u0000-\u001f]/.test(assetPath)) return
    if (!statSync(join(process.cwd(), 'public', assetPath), { throwIfNoEntry: false })?.isFile()) return
  } catch {
    return
  }

  return { url, alt: image.alt, width: image.width, height: image.height }
}

export function getLocalBusinessData(homeUrl: URL | undefined, site: StudioConfig = studio) {
  const business = site.seo.localBusiness
  const address = site.contact.address?.trim()
  if (!homeUrl || !address || !business || !/^[A-Z]{2}$/.test(business.countryCode)
    || (business.type !== 'LocalBusiness' && business.type !== 'AutomotiveBusiness')) return

  return {
    '@context': 'https://schema.org',
    '@type': business.type,
    '@id': new URL('#business', homeUrl).href,
    name: site.name,
    url: homeUrl.origin,
    telephone: site.contact.phone?.number,
    address: {
      '@type': 'PostalAddress',
      streetAddress: address,
      addressLocality: site.city,
      postalCode: business.postalCode?.trim() || undefined,
      addressCountry: business.countryCode,
    },
  }
}
