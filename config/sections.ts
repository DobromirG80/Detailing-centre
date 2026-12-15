import { catalogPriceNote, faqs, fragrances, inquiryCopy, materials, results, studio, type SectionId } from './site'
import { packages, serviceCategories } from '../data/studio'

export const sectionSettings = {
  packages: true,
  services: true,
  materials: true,
  fragrance: true,
  results: true,
  demoResults: true, // Showcase labeled illustrations independently of inquiry mode.
  testimonials: true,
  about: true,
  owner: true,
  guarantee: true,
  faq: true,
}

export const inquiryAnchor = 'zayavka'

interface SectionDefinition {
  id: SectionId
  anchor: string
  headingId: string
  navLabel?: string
  footer?: boolean
}

// Order here sets both the homepage order and the visible section numbers.
const definitions: readonly SectionDefinition[] = [
  { id: 'packages', anchor: 'paketi', headingId: 'packages-title', navLabel: 'Пакети' },
  { id: 'services', anchor: 'uslugi', headingId: 'services-title', navLabel: 'Услуги', footer: true },
  { id: 'materials', anchor: 'materiali', headingId: 'materials-title' },
  { id: 'results', anchor: 'rezultati', headingId: 'results-title', navLabel: 'Резултати' },
  { id: 'about', anchor: 'studio', headingId: 'about-title' },
  { id: 'faq', anchor: 'vaprosi', headingId: 'faq-title', navLabel: 'Въпроси', footer: true },
  { id: 'inquiry', anchor: inquiryAnchor, headingId: 'inquiry-title' },
]

export interface ActiveSection extends SectionDefinition {
  number: string
  eyebrow: string
  title: string
}

export const activePackages = sectionSettings.packages ? packages : []
export const activeFragrance = sectionSettings.materials && sectionSettings.fragrance && fragrances.length
  ? studio.fragrance : undefined
export const activeMaterials = sectionSettings.materials ? materials : []
export const activeServices = sectionSettings.services
  ? serviceCategories.map((group) => ({
    ...group,
    services: group.services.filter((service) => !service.requiresFragrance || activeFragrance),
  })).filter((group) => group.services.length)
  : []

const isDemo = studio.mode === 'demo'
export const activeResults = sectionSettings.results
  ? results.filter((result) => sectionSettings.demoResults || !result.demoOnly).map((result) => ({
    ...result,
    testimonial: sectionSettings.testimonials && (isDemo || !result.testimonial?.demoOnly)
      ? result.testimonial : undefined,
  }))
  : []
export const activeOwner = sectionSettings.owner && (isDemo || !studio.owner?.demoOnly) ? studio.owner : undefined
export const activeGuarantee = sectionSettings.guarantee && (isDemo || !studio.guarantee?.demoOnly) ? studio.guarantee : undefined

const list = new Intl.ListFormat('bg', { type: 'conjunction' })
const visibleServices = activeServices.flatMap(({ services }) => services)
export const activeFaqs = sectionSettings.faq ? faqs.flatMap((entry) => {
  if (entry.requiresService && !visibleServices.some(({ id }) => id === entry.requiresService)) return []
  if ('a' in entry) return [{ ...entry, a: isDemo ? entry.a : entry.studioAnswer ?? entry.a }]
  if (entry.kind === 'price') {
    const hasStartingPrice = activePackages.length > 0 || visibleServices.some(({ from }) => from !== undefined)
    return hasStartingPrice ? [{ ...entry, a: catalogPriceNote }] : []
  }
  if (!activePackages.length) return []
  if (entry.kind === 'durations') {
    const durations = activePackages.map((pack) => `${pack.duration} за „${pack.name}“`)
    return [{ ...entry, a: `Предвиди ${list.format(durations)}. Точният срок зависи от състоянието на автомобила и избраните услуги.` }]
  }
  const summaries = activePackages.flatMap((pack) => pack.summary ? [`„${pack.name}“ ${pack.summary}.`] : [])
  return summaries.length
    ? [{ ...entry, a: `${summaries.join(' ')} Ако се колебаеш, избери „${inquiryCopy.unsure}“ във формата.` }]
    : []
}) : []

const hasContent: Record<Exclude<SectionId, 'inquiry'>, boolean> = {
  packages: activePackages.length > 0,
  services: activeServices.length > 0,
  materials: activeMaterials.length > 0 || Boolean(activeFragrance),
  results: activeResults.length > 0,
  about: Boolean(studio.aboutText?.trim() || activeOwner || activeGuarantee),
  faq: activeFaqs.length > 0,
}

export const activeSections: ActiveSection[] = definitions
  .filter(({ id }) => id === 'inquiry' || (sectionSettings[id] && hasContent[id]))
  .map((section, index) => ({
    ...section,
    ...studio.sections[section.id],
    number: String(index + 1).padStart(2, '0'),
  }))

export const headerNavigation = activeSections.flatMap(({ anchor, navLabel }) =>
  navLabel ? [{ href: `#${anchor}`, label: navLabel }] : [])
export const footerNavigation = activeSections.flatMap(({ anchor, navLabel, footer }) =>
  footer && navLabel ? [{ href: `#${anchor}`, label: navLabel }] : [])
