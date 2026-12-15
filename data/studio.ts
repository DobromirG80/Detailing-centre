import { inquiryCopy, studio, type LocalAsset } from '../config/site'

export type VehicleSize = 'small' | 'medium' | 'large'
export const defaultVehicleSize = 'small' satisfies VehicleSize

const vehicleSizes: { id: VehicleSize; name: string; kind: string }[] = [
  { id: 'small', name: 'Малка', kind: 'хечбек' },
  { id: 'medium', name: 'Средна', kind: 'седан или комби' },
  { id: 'large', name: 'Голяма', kind: 'SUV или джип' },
]

export type CatalogIcon = 'seat' | 'car' | 'paint' | 'shield' | 'shield-check' | 'extras' | 'drop' | 'sparkles'

export interface StudioPackage {
  id: string
  icon?: CatalogIcon
  featured?: boolean
  summary?: string
  name: string
  category: string
  duration: string
  prices: Record<VehicleSize, number>
  image: LocalAsset
  alt: string
  includes: string[]
  includesPackage?: string
  exclusion: string
}

export const packages: StudioPackage[] = [
  {
    id: 'interior', icon: 'seat', summary: 'е за интериора', name: 'Чист салон', category: 'За интериора', duration: '3–5 часа',
    prices: { small: 89, medium: 109, large: 129 }, image: '/images/interior.webp',
    alt: 'Почистване на кожена седалка с фина четка и ръкавици.',
    includes: ['Прахосмукиране на салона', 'Почистване на табло, кори, стъкла и постелки', 'Локално третиране на петна'],
    exclusion: 'Цялостното пране се заявява отделно.',
  },
  {
    id: 'complete', icon: 'car', featured: true, summary: 'добавя ръчно измиване и силант отвън, без полиране', name: 'Пълен детайлинг', category: 'За салона и екстериора', duration: '1 работен ден',
    prices: { small: 169, medium: 199, large: 239 }, image: '/images/exterior.webp',
    alt: 'Ръчно измиване на сив хечбек с пяна и мека ръкавица.',
    includesPackage: 'interior',
    includes: ['Ръчно измиване на купето и джантите', 'Отстраняване на полепнали замърсявания от лака и защита със силант'],
    exclusion: 'Без полиране.',
  },
  {
    id: 'correction', icon: 'shield-check', summary: 'е за лака — полиране и базова керамика, без салон', name: 'Корекция и защита', category: 'За лаковото покритие', duration: '1–2 работни дни',
    prices: { small: 329, medium: 369, large: 429 }, image: '/images/polishing.webp',
    alt: 'Полираща машина с мек пад върху тъмен автомобилен лак.',
    includes: ['Измиване, подготовка и оглед на лака', 'Едностъпково полиране', 'Базово керамично покритие'],
    exclusion: 'Без почистване на салона.',
  },
]

export interface StudioService { id: string; name: string; description?: string; from?: number; suffix?: string; quote?: string; note?: string; duration?: string; icon?: CatalogIcon; requiresFragrance?: boolean }
export interface ServiceCategory { id: string; name: string; icon?: CatalogIcon; services: StudioService[] }

export const serviceCategories: ServiceCategory[] = [
  { id: 'cabin', icon: 'seat', name: 'Интериор', services: [
    { id: 'deep-clean', name: 'Детайлно почистване', from: 89, description: 'Табло, кори и повърхности в салона.' },
    { id: 'extraction', icon: 'drop', name: 'Екстракционно пране', from: 69, description: 'Дълбоко почистване на текстилна тапицерия.' },
    { id: 'leather', icon: 'sparkles', name: 'Почистване и подхранване на кожа', from: 49, description: 'Грижа за кожените седалки и детайли.' },
    { id: 'odours', name: 'Третиране на миризми', quote: 'След оглед', description: 'Обработка според източника на миризмата.' },
  ] },
  { id: 'outside', icon: 'car', name: 'Екстериор', services: [
    { id: 'wash', name: 'Ръчно измиване', from: 39, description: 'Щадящо измиване на купето на ръка.' },
    { id: 'decontamination', name: 'Отстраняване на полепнали замърсявания от лака', from: 59, description: 'Подготовка на лака за полиране или защита.' },
    { id: 'wheels', name: 'Дълбоко почистване на джанти', from: 35, description: 'Отстраняване на наслоения и спирачен прах.' },
  ] },
  { id: 'paint', icon: 'paint', name: 'Корекция', services: [
    { id: 'one-step', name: 'Едностъпково полиране', from: 179, description: 'За фини следи по лака и повече блясък.' },
    { id: 'multi-step', name: 'Многостъпкова корекция', quote: 'След оглед', description: 'Полиране в няколко стъпки според лака.' },
    { id: 'headlights', name: 'Възстановяване на фарове', from: 69, suffix: 'за чифт', description: 'Полиране на помътнели фарове.' },
  ] },
  { id: 'protection', icon: 'shield', name: 'Защита', services: [
    { id: 'wax', name: 'Вакса или силант', from: 49, description: 'Защитен слой за лака след измиване.' },
    { id: 'coating', name: 'Керамично покритие с подготовка', from: 259, note: 'Без корекция на лака.' },
    { id: 'film', name: 'Прозрачно защитно фолио PPF', quote: 'След оглед и според зоната', description: 'За зоните, изложени на удари от камъчета.' },
  ] },
  { id: 'extras', icon: 'extras', name: 'Допълнителни', services: [
    { id: 'windshield', name: 'Хидрофобна обработка на предно стъкло', from: 35, description: 'Водоотблъскващ слой за стъклото.' },
    { id: 'engine', name: 'Почистване на двигателен отсек', from: 49, note: 'При подходящо състояние.' },
    { id: 'scent', requiresFragrance: true, name: 'Финален аромат', quote: 'По избор', description: 'Аромат за салона по твой избор.' },
  ] },
]

export const sizes = vehicleSizes.map((size) => ({ ...size, label: `${size.name} · ${size.kind}` }))
export const priceAmount = (amount: number) => `${amount} ${studio.currencySymbol}`
export const startingPrice = (amount: number) => `${studio.pricePrefix} ${priceAmount(amount)}`
export function servicePrice(service: StudioService) {
  return service.from !== undefined ? `${startingPrice(service.from)}${service.suffix ? ` ${service.suffix}` : ''}` : service.quote || inquiryCopy.inspection
}
export function getQuote(id: string, size: VehicleSize) {
  const pack = packages.find((entry) => entry.id === id)
  if (pack) return { price: startingPrice(pack.prices[size]), detail: pack.duration }
  const service = serviceCategories.flatMap((group) => group.services).find((entry) => entry.id === id)
  return service ? { price: servicePrice(service), detail: service.note ?? service.duration } : { price: inquiryCopy.inspection, detail: undefined }
}
