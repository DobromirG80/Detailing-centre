import type { MetadataRoute } from 'next'
import { indexableHomeUrl } from '@/config/seo'

export default function sitemap(): MetadataRoute.Sitemap {
  return indexableHomeUrl ? [{ url: indexableHomeUrl.origin }] : []
}
