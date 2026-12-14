import type { MetadataRoute } from 'next'
import { studio } from '@/config/site'
import { indexableHomeUrl } from '@/config/seo'

export default function robots(): MetadataRoute.Robots {
  // Search crawlers can read noindex on any reachable demo page. Private deployments use access control.
  const publicRules = { allow: '/', disallow: '/api/' }
  const preferences = studio.seo.crawlers
  const optionalCrawlers = [
    { userAgent: 'OAI-SearchBot', allowed: preferences?.openAiSearch },
    { userAgent: 'GPTBot', allowed: preferences?.openAiTraining },
    { userAgent: 'Google-Extended', allowed: preferences?.googleExtended },
  ]

  return {
    rules: [
      { userAgent: '*', ...publicRules },
      ...optionalCrawlers.map(({ userAgent, allowed }) => ({
        userAgent,
        ...(indexableHomeUrl && allowed === true ? publicRules : { disallow: '/' }),
      })),
    ],
    sitemap: indexableHomeUrl ? new URL('/sitemap.xml', indexableHomeUrl).href : undefined,
  }
}
