import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getIndexableHomeUrl, getLocalBusinessData, getSharingImage } from '../config/seo'
import { studio, type StudioConfig } from '../config/site'

const production = {
  VERCEL: '1',
  VERCEL_ENV: 'production',
  VERCEL_TARGET_ENV: 'production',
  VERCEL_PROJECT_PRODUCTION_URL: 'atelier.example',
}
const site: StudioConfig = {
  ...studio,
  name: 'Синтетично студио',
  city: 'Русе',
  country: 'България',
  mode: 'studio',
  contact: { address: 'Примерен адрес', phone: { number: '+12025550123', label: '+1 202 555 0123' } },
  seo: {
    ...studio.seo,
    index: true,
    siteUrl: 'https://atelier.example',
    localBusiness: { type: 'LocalBusiness', countryCode: 'BG' },
    openGraphImage: { image: '/images/inspection-480.webp', alt: 'Примерна снимка на студиото', width: 480, height: 322 },
  },
}

test('requires both explicit studio launch approval and a Vercel Production context', () => {
  assert.equal(getIndexableHomeUrl(site, production)?.href, 'https://atelier.example/')
  assert.equal(getIndexableHomeUrl({ ...site, mode: 'demo' }, production), undefined)
  assert.equal(getIndexableHomeUrl({ ...site, seo: { ...site.seo, index: false } }, production), undefined)
  assert.equal(getIndexableHomeUrl({ ...site, seo: { ...site.seo, index: undefined } }, production), undefined)
  assert.equal(getIndexableHomeUrl(site, { NODE_ENV: 'production' }), undefined)
  assert.equal(getIndexableHomeUrl(site, { ...production, VERCEL_ENV: 'preview' }), undefined)
  assert.equal(getIndexableHomeUrl(site, { ...production, VERCEL_TARGET_ENV: 'staging' }), undefined)
  assert.equal(getIndexableHomeUrl(site, { ...production, VERCEL_TARGET_ENV: undefined }), undefined)
})

test('validates the exact HTTPS root origin against the project domain', () => {
  assert.equal(getIndexableHomeUrl({ ...site, seo: { ...site.seo, siteUrl: 'https://atelier.example/' } }, production)?.href,
    'https://atelier.example/')
  const invalidOrigins = [
    undefined, 'https://', 'https://other.example', 'https://atelier.example/subdir',
    'https://atelier.example/?source=campaign', 'https://atelier.example/#home',
    'https://username@atelier.example', 'https://atelier.example:444',
  ] as const
  for (const siteUrl of invalidOrigins) {
    assert.equal(getIndexableHomeUrl({ ...site, seo: { ...site.seo, siteUrl } }, production), undefined, siteUrl)
  }
  assert.equal(getIndexableHomeUrl(site, { ...production, VERCEL_PROJECT_PRODUCTION_URL: undefined }), undefined)
})

test('requires public location and contact facts independently of inquiry mode', () => {
  for (const inquiryMode of [undefined, 'demo', 'production']) {
    assert.equal(getIndexableHomeUrl(site, { ...production, INQUIRY_MODE: inquiryMode })?.href, 'https://atelier.example/')
  }
  assert.equal(getIndexableHomeUrl({ ...site, contact: { address: 'Примерен адрес' } }, production), undefined)
  assert.equal(getIndexableHomeUrl({ ...site, contact: { email: 'studio@atelier.example' } }, production), undefined)
  assert.equal(getIndexableHomeUrl({
    ...site, contact: { serviceArea: 'Русе и околността', email: 'studio@atelier.example' },
  }, production)?.href, 'https://atelier.example/')
})

test('publishes the approved sharing image only for an indexable homepage and an existing public asset', () => {
  const url = getIndexableHomeUrl(site, production)
  const image = site.seo.openGraphImage
  assert.ok(image)
  const published = getSharingImage(url, image)
  assert.equal(published?.url.href, 'https://atelier.example/images/inspection-480.webp')
  assert.deepEqual([published?.alt, published?.width, published?.height], [image.alt, 480, 322])
  assert.equal(getSharingImage(url, { ...image, image: '/images/studio.webp' }), undefined)
  assert.equal(getSharingImage(url, { ...image, image: '/images' }), undefined)
  assert.equal(getSharingImage(url, { ...image, image: '/images/inspection-480.webp/extra' }), undefined)
  assert.equal(getSharingImage(undefined, image), undefined)
  assert.equal(getSharingImage(url, { ...image, image: '//other.example/image.webp' }), undefined)
  assert.equal(getSharingImage(url, { ...image, width: 0 }), undefined)
  assert.equal(getSharingImage(url, { ...image, alt: ' ' }), undefined)
})

test('business JSON-LD uses public facts and stays absent without an approved public street address', () => {
  const url = getIndexableHomeUrl(site, production)
  const business = getLocalBusinessData(url, site)
  assert.equal(business?.['@type'], 'LocalBusiness')
  assert.equal(business?.['@id'], 'https://atelier.example/#business')
  assert.equal(business?.url, 'https://atelier.example')
  assert.equal(business?.name, site.name)
  assert.equal(business?.address.streetAddress, site.contact.address)
  assert.equal(business?.telephone, site.contact.phone?.number)
  assert.equal(getLocalBusinessData(url, {
    ...site, seo: { ...site.seo, localBusiness: { type: 'AutomotiveBusiness', countryCode: 'BG' } },
  })?.['@type'], 'AutomotiveBusiness')
  assert.equal(getLocalBusinessData(url, { ...site, contact: { serviceArea: 'Русе и околността' } }), undefined)
  assert.equal(getLocalBusinessData(url, { ...site, seo: { ...site.seo, localBusiness: undefined } }), undefined)
  assert.equal(getLocalBusinessData(undefined, site), undefined)
})
