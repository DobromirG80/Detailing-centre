export type SectionId = 'packages' | 'services' | 'materials' | 'results' | 'about' | 'faq' | 'inquiry'
export type LocalAsset = `/${string}`
type HttpsUrl = `https://${string}`
type HexColor = `#${string}`

export interface BrandTheme {
  '--background': HexColor
  '--foreground': HexColor
  '--card': HexColor
  '--popover': HexColor
  '--primary': HexColor
  '--primary-foreground': HexColor
  '--primary-hover': HexColor
  '--secondary': HexColor
  '--muted': HexColor
  '--muted-foreground': HexColor
  '--accent': HexColor
  '--border': HexColor
  '--input': HexColor
  '--destructive': HexColor
  '--header-surface': HexColor
  '--surface-tinted': HexColor
  '--strip-surface': HexColor
  '--menu-surface': HexColor
  '--selection-surface': HexColor
  '--selection-border': HexColor
  '--feature-border': HexColor
  '--quiet': HexColor
  '--radius': `${number}rem`
}

interface Photo {
  id: string
  src: LocalAsset
  sources?: readonly { src: LocalAsset; width: number }[]
  title: string
  alt: string
}

interface ImageContent {
  image: LocalAsset
  alt: string
}

interface Material extends ImageContent {
  id: string
  name: string
  text: string
}

export interface GalleryResult {
  id: string
  demoOnly?: boolean
  handle?: 'brush' | 'polisher'
  car: string
  service: string
  before: LocalAsset
  after: LocalAsset
  beforeAlt: string
  afterAlt: string
  description: string
  testimonial?: { author: string; quote: string; demoOnly?: boolean }
}

interface FaqEntry {
  id: string
  q: string
  requiresService?: string
}

type FaqConfig = FaqEntry & ({ a: string; studioAnswer?: string } | { kind: 'packages' | 'durations' | 'price' })

export interface StudioConfig {
  name: string
  signature: string
  city: string
  country: string
  footerTagline: string
  description: string
  cta: string
  mode: 'demo' | 'studio'
  demoLabel: string
  logo: LocalAsset | null
  contact: {
    name?: string
    phone?: { label: string; number: `+${number}` }
    email?: string
    address?: string
    serviceArea?: string
    hours?: readonly { days: string; time: string }[]
    mapPreview?: ImageContent
    mapUrl?: HttpsUrl
    mapEmbedUrl?: HttpsUrl
  }
  social: { instagram?: HttpsUrl; facebook?: HttpsUrl }
  privacy: {
    summary?: string
    policyPath?: LocalAsset
    production?: {
      controller: string
      contactEmail: string
      purpose: string
      legalBasis: string
      retention: string
      recipients: string
      rights: string
      rightsRequests?: string
      complaints?: string
      transfers?: string
      technicalProcessing?: string
      browserStorage?: string
    }
  }
  seo: {
    title: string
    description?: string
    demoDescriptionSuffix: string
    icon: LocalAsset
    siteUrl?: HttpsUrl
    openGraphImage?: ImageContent & { width: number; height: number }
    localBusiness?: {
      type: 'LocalBusiness' | 'AutomotiveBusiness'
      countryCode: string
      postalCode?: string
    }
    crawlers?: {
      openAiSearch?: boolean
      openAiTraining?: boolean
      googleExtended?: boolean
    }
    index?: boolean
  }
  theme: BrandTheme
  hero: {
    eyebrow: string
    headline: readonly [string, string, string]
    principles: readonly { icon: 'handwork' | 'inspection' | 'quote'; text: string }[]
    photos: readonly [Photo, ...Photo[]]
  }
  sections: Record<SectionId, { eyebrow: string; title: string }>
  priceNote: string
  pricePrefix: string
  currencySymbol: string
  sizeLabel: string
  serviceIntro: string
  serviceNote: string
  demoServiceNote: string
  fragrance?: ImageContent & { title: string; label: string }
  resultHint: string
  before: string
  after: string
  visualization: string
  fictionalReview: string
  aboutText?: string
  owner?: ImageContent & { demoOnly?: boolean; name: string; age?: string; label?: string; bio: string; quote?: string }
  guarantee?: { demoOnly?: boolean; label?: string; eyebrow: string; title: string; text: string }
  accessibility: Record<
    'mainNav' | 'footerNav' | 'menu' | 'closeMenu' | 'skip' | 'top' | 'previous' | 'next'
    | 'photo' | 'of' | 'compare' | 'beforePortion' | 'services' | 'updatedPrices', string
  >
  inquiry: {
    headlineAccent: string
    introduction: string
    defaultSelection: { groupId: string; serviceId: string }
    simulateFailure?: boolean
    demoContact?: { phoneLabel?: string; hours?: StudioConfig['contact']['hours']; showMap?: boolean }
  }
}

export const inquiryCopy = {
  eyebrow: 'Заявка за детайлинг',
  description: 'Избери грижа за своя автомобил и остави контакти за връзка.',
  categories: 'Категория',
  service: 'Пакет или услуга',
  chooseService: 'Избери услуга',
  name: 'Име и фамилия',
  phone: 'Телефон',
  email: 'Имейл',
  emailPlaceholder: 'ime@example.com',
  emailError: 'Въведи един валиден имейл адрес.',
  namePlaceholder: 'Твоето име',
  phonePlaceholder: '08XX XXX XXX',
  unsure: 'Не съм сигурен',
  unsureDescription: 'Ще уточним при оглед',
  packages: 'Пакети',
  price: 'Примерна начална цена',
  inspection: 'След оглед',
  submit: 'Изпрати запитване',
  pending: 'Обработваме демо запитването…',
  success: 'Демо запитването е завършено. Данните не са изпратени или запазени.',
  error: 'Демо запитването не завърши. Опитай отново.',
  nameError: 'Въведи име с поне две букви.',
  phoneError: 'Въведи валиден телефонен номер със 7 до 15 цифри.',
  demoNotice: 'Демо форма. Използвай примерни данни. Формата не изпраща и не съхранява информация.',
  privacyNotice: 'Използваме името, телефона, имейла и избраната услуга, за да обработим запитването, да изпратим потвърждение за получаването му и да се свържем с теб.',
  unavailableNotice: 'Онлайн формата в момента не приема запитвания.',
  noBooking: 'Запитването не представлява резервация.',
  privacy: 'Политика за поверителност',
  privacyAcknowledgmentStart: 'Запознах се с',
  privacyAcknowledgmentLink: 'Политиката за поверителност',
  privacyAcknowledgmentEnd: 'и съм информиран как ще бъдат обработени личните ми данни.',
  privacyAcknowledgmentError: 'Потвърди, че си запознат с Политиката за поверителност.',
  privacyShort: 'Поверителност',
  contact: 'Свържи се с нас',
  hours: 'Работно време',
  visit: 'Посети нашето студио',
  serviceArea: 'Район на обслужване',
  directions: 'Виж упътване до студиото',
  areaMap: 'Виж района на картата',
  loadMap: 'Зареди карта от Google Maps',
  mapTitle: 'Карта в Google Maps',
  demoLocation: 'Демонстрационна локация',
  follow: 'Последвай ни',
}

export const inquiryPrivacyPath = '/poveritelnost'

export const studio: StudioConfig = {
  name: 'DocDetail',
  signature: 'Детайлинг студио',
  city: 'Варна',
  country: 'България',
  footerTagline: 'Детайлинг · Полиране · Защита на лака',
  description: 'Полиране на автомобилен лак, детайлно почистване на салона и грижа за екстериора.',
  cta: 'Заяви детайлинг',
  demoLabel: 'Демо сайт',
  mode: 'studio',
  logo: null,
  contact: {
    name: 'Добромир Григоров',
    phone: { label: '0899931234', number: '+359899931234' },
    email: 'dobchobelyata07@gmail.com',
  },
  social: {},
  privacy: {
    summary: 'Онлайн формата е достъпна за защитен тест. Използвай само измислени данни за клиента и тестов имейл адрес, за който имаш разрешение.',
    production: {
      controller: 'Добромир Григоров, DocDetail, Варна, България',
      contactEmail: 'dobchobelyata07@gmail.com',
      purpose: 'В защитения тест проверяваме записването на запитването, известяването на студиото, потвърждението до тестовия имейл и защитата срещу злоупотреби. Формата не потвърждава резервация.',
      legalBasis: 'За защитения технически тест, контрола на достъпа и диагностиката основанието е легитимният интерес на администратора да осигури сигурна и работеща форма по чл. 6, пар. 1, б. „е“ от Регламент (ЕС) 2016/679. Отметката отбелязва, че си прочел информацията за поверителност.',
      retention: 'След документиране на резултатите от теста изтриваме тестовите записи и копията на имейлите под наш контрол. Историята, техническите записи и резервните копия при доставчиците се управляват според приложимите им политики и настройки.',
      recipients: 'Достъп до запитванията имат администраторът и упълномощените участници, които извършват теста. Vercel осигурява хостинг, контрол на достъпа и ограничаване на заявките. Cloudflare Turnstile проверява за автоматизиран трафик. Google Apps Script записва данните в частна таблица в Google Sheets и чрез MailApp изпраща известие до упълномощената служебна поща и потвърждение до въведения тестов имейл. Доставчикът на тестовата поща обработва полученото съобщение.',
      rights: 'Можеш да поискаш достъп, поправка, изтриване или ограничаване на обработването и, когато е приложимо, преносимост. Имаш право да възразиш срещу обработване въз основа на легитимен интерес по причини, свързани с твоята конкретна ситуация.',
      rightsRequests: 'За да упражниш правата си, пиши на dobchobelyata07@gmail.com.',
      complaints: 'Можеш да подадеш жалба до Комисията за защита на личните данни.',
      technicalProcessing: 'При защитения достъп и проверката срещу злоупотреби могат да се обработват технически данни като IP адрес, време на заявката и сигнали от браузъра. Cloudflare посочва сред сигналите на Turnstile още TLS отпечатък, User-Agent и произхода на заявката.',
      browserStorage: 'Според документацията на Vercel при допуснат достъп Vercel Authentication задава бисквитка за съответния адрес. Turnstile издава токен за проверката. Cloudflare описва възможност за допълнителна бисквитка cf_clearance, ако за конкретния widget е включена предварителна проверка (pre-clearance).',
    },
  },
  aboutText: 'DocDetail предлага интериорен и екстериорен детайлинг, полиране и защита на лака с вакса, силант, керамично покритие или PPF. Можеш да избереш пакет или отделна услуга според състоянието на автомобила.',
  seo: {
    title: 'DocDetail — Полиране и автомобилен детайлинг',
    description: 'Интериорен и екстериорен детайлинг, полиране, керамично покритие и защитно фолио PPF от DocDetail. Разгледай пакетите, услугите и началните цени.',
    index: false,
    demoDescriptionSuffix: 'Демонстрационен сайт. Посочените цени са примерни.',
    icon: '/icon.svg',
  },
  theme: {
    '--background': '#101010',
    '--foreground': '#f5f5f5',
    '--card': '#1b1b1b',
    '--popover': '#222222',
    '--primary': '#ffffff',
    '--primary-foreground': '#141414',
    '--primary-hover': '#dedede',
    '--secondary': '#2a2a2a',
    '--muted': '#242424',
    '--muted-foreground': '#b6b6b6',
    '--accent': '#353535',
    '--border': '#3b3b3b',
    '--input': '#6b6b6b',
    '--destructive': '#f5f5f5',
    '--header-surface': '#101010f5',
    '--surface-tinted': '#171717',
    '--strip-surface': '#191919',
    '--menu-surface': '#1a1a1a',
    '--selection-surface': '#303030',
    '--selection-border': '#a6a6a6',
    '--feature-border': '#828282',
    '--quiet': '#adadad',
    '--radius': '.35rem',
  },
  hero: {
    eyebrow: 'Студио за детайлинг',
    headline: ['Автомобилен', 'детайлинг', 'DocDetail'],
    principles: [
      { icon: 'handwork', text: 'Ръчна работа' },
      { icon: 'inspection', text: 'Оглед под лампа' },
      { icon: 'quote', text: 'Цена преди работа' },
    ],
    photos: [
      {
        id: 'inspection', src: '/images/inspection.webp', title: 'Оглед на лака',
        alt: 'Оглед на лака на графитен автомобил с работна лампа.',
        sources: [
          { src: '/images/inspection-480.webp', width: 480 },
          { src: '/images/inspection-832.webp', width: 832 },
          { src: '/images/inspection.webp', width: 1264 },
        ],
      },
      { id: 'interior', src: '/images/interior.webp', title: 'Грижа за салона', alt: 'Детайлно почистване на шева на кожена седалка с мека четка.' },
      { id: 'polishing', src: '/images/polishing.webp', title: 'Полиране на лака', alt: 'Едностъпково полиране на тъмен капак с машина и мек пад.' },
    ],
  },
  sections: {
    packages: { eyebrow: 'Грижа за твоя автомобил', title: 'Пакети и цени' },
    services: { eyebrow: 'Поотделно', title: 'Всички услуги' },
    materials: { eyebrow: 'На работната маса', title: 'С какво работим' },
    results: { eyebrow: 'Преди и след', title: 'Виж разликата отблизо' },
    about: { eyebrow: 'Зад детайла', title: 'За студиото' },
    faq: { eyebrow: 'Добре е да знаеш', title: 'Чести въпроси' },
    inquiry: { eyebrow: 'Направи първата стъпка', title: 'Твоят автомобил заслужава повече.' },
  },
  priceNote: 'Крайната цена зависи от размера и състоянието на автомобила. Уточнява се при оглед според избраните услуги.',
  pricePrefix: 'от',
  currencySymbol: '€',
  sizeLabel: 'Размер на автомобила',
  serviceIntro: 'Не ти трябва цял пакет? Виж какво можем да направим само за зоната, която има нужда от грижа.',
  serviceNote: 'Начални цени',
  demoServiceNote: 'Примерни начални цени',
  fragrance: { title: 'Аромат за автомобила', label: 'По избор', image: '/images/fragrances.webp', alt: 'Три малки стъклени флакона за автомобилен аромат с дървени капачки.' },
  resultHint: 'Плъзни разделителя, за да сравниш.',
  before: 'Преди', after: 'След', visualization: 'Демо визуализация', fictionalReview: 'Измислен отзив',
  inquiry: {
    headlineAccent: 'Всичко започва с оглед.',
    introduction: 'Защитен тест. Използвай измислени данни за клиента и имейл адрес, за който имаш разрешение.',
    defaultSelection: { groupId: 'cabin', serviceId: 'deep-clean' },
    demoContact: { showMap: true },
  },
  accessibility: {
    mainNav: 'Основна навигация', footerNav: 'Връзки в края на страницата', menu: 'Меню', closeMenu: 'Затвори менюто',
    skip: 'Към основното съдържание', top: 'Към началото',
    previous: 'Предишна снимка от студиото', next: 'Следваща снимка от студиото',
    photo: 'Снимка', of: 'от', compare: 'Сравни снимките преди и след', beforePortion: 'от снимката преди обработката',
    services: 'услуги', updatedPrices: 'Начални цени за избрания размер',
  },
}

export const catalogPriceNote = studio.mode === 'demo' ? `Цените са примерни. ${studio.priceNote}` : studio.priceNote

export const materials: readonly Material[] = [
  { id: 'compounds', name: 'Полиращи пасти', image: '/images/compounds.webp', alt: 'Полиращи пасти и меки падове на работната маса.', text: 'Коригираща и финишна паста, подходящи падове и тестова зона преди работа.' },
  { id: 'ppf', name: 'Защитно фолио PPF', image: '/images/ppf.webp', alt: 'Поставяне на прозрачно защитно фолио върху автомобилен капак.', text: 'Прозрачно фолио, което пази лака от камъчета в изложените зони — броня, капак и огледала.' },
  { id: 'ceramic', name: 'Керамично покритие', image: '/images/ceramic.webp', alt: 'Стъклен флакон с керамика и апликатор за нанасяне.', text: 'Керамика или силант според това как ползваш колата. Керамиката улеснява миенето и поддръжката, но не заменя PPF.' },
  { id: 'upholstery', name: 'Кожа и текстил', image: '/images/brushes.webp', alt: 'Меки четки и микрофибърна кърпа върху кожения салон.', text: 'Отделни препарати и подходящи четки за всяка повърхност. Кожата и текстилът имат различни нужди.' },
]
export const results: readonly GalleryResult[] = [
  { id: 'golf', demoOnly: true, handle: 'brush', car: 'VW Golf 7', service: 'Почистване на салона', before: '/images/golf-before.webp', after: '/images/golf-after.webp', beforeAlt: 'Седалката преди почистване с прах и петна до шева.', afterAlt: 'Същата седалка след почистване, с лека остатъчна следа до шева.', description: 'Следите от употреба се виждат по-слабо. Старото петно до шева остана леко видимо.' },
  { id: 'bmw', demoOnly: true, handle: 'polisher', car: 'BMW 3 Series', service: 'Едностъпково полиране', before: '/images/bmw-before.webp', after: '/images/bmw-after.webp', beforeAlt: 'Фини кръгови следи и по-дълбока драскотина в лака преди полиране.', afterAlt: 'Същият капак след полиране с по-слаби кръгови следи и останалата драскотина.', description: 'Фините кръгови следи се виждат по-слабо. Дълбоката драскотина остана.' },
]

export const faqs: readonly FaqConfig[] = [
  { id: 'package-fit', q: 'Кой пакет е подходящ за моята кола?', kind: 'packages' },
  { id: 'starting-price', q: 'Защо цената е „от“?', kind: 'price' },
  { id: 'timing', q: 'Колко време ще остане колата?', kind: 'durations' },
  { id: 'results-expectations', q: 'Ще изчезнат ли всички драскотини, петна и миризми?', a: 'Не. Фините следи обикновено намаляват, но старите петна и упоритите миризми изискват оглед. Дълбока драскотина през лака може да има нужда от боядисване, не от полиране.' },
  { id: 'ceramic-protection', q: 'Керамиката пази ли от камъчета?', requiresService: 'coating', a: 'Не. Керамичното покритие улеснява миенето и поддръжката. Прозрачното защитно фолио (PPF) помага да се намалят следите от камъчета в покритите зони.' },
  { id: 'polishing-steps', q: 'Как се избира между едностъпково и многостъпково полиране?', requiresService: 'multi-step', a: 'Едностъпковото полиране е подходящо за фини следи и освежаване на блясъка. При по-силно изразени следи огледът на лака показва дали има смисъл от полиране в няколко стъпки.' },
  {
    id: 'inquiry', q: 'Заявката означава ли, че имам запазен час?',
    a: 'Не. Формата е демонстрационна. Тя не изпраща данни и не запазва час.',
    studioAnswer: 'Не. Запитването е първа стъпка. Часът е запазен едва след като студиото го потвърди.',
  },
]

export const fragrances = [
  { id: 'citrus', label: 'Свеж цитрус' },
  { id: 'cotton', label: 'Чист памук' },
  { id: 'cedar', label: 'Кожа и кедър' },
  { id: 'none', label: 'Без аромат' },
] as const satisfies readonly { id: 'citrus' | 'cotton' | 'cedar' | 'none'; label: string }[]
