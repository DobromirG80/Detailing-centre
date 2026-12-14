import type { Metadata } from 'next'
import { Fragment } from 'react'
import { inquiryAnchor } from '@/config/sections'
import { inquiryCopy, studio } from '@/config/site'

const title = `${inquiryCopy.privacy} — ${studio.name}`
const description = studio.mode === 'demo'
  ? 'Информация за поверителността и обработването на примерни данни във формата на демонстрационния сайт.'
  : 'Информация за поверителността при запитване до студиото и за обработването на лични данни.'

export const metadata: Metadata = {
  title,
  description,
  robots: { index: false, follow: true },
  openGraph: { title, description, type: 'website', locale: 'bg_BG', siteName: studio.name },
  twitter: { card: 'summary', title, description },
}

export default function InquiryPrivacy() {
  const policy = studio.privacy.production
  const additionalDisclosures = policy ? [
    { term: 'Как да упражниш правата си', description: policy.rightsRequests },
    { term: 'Жалба до надзорен орган', description: policy.complaints },
    { term: 'Международно предаване и гаранции', description: policy.transfers },
    { term: 'Технически данни и защита на сайта', description: policy.technicalProcessing },
    { term: 'Бисквитки и локално съхранение', description: policy.browserStorage },
  ] : []
  return (
    <main className="wrap page-section inquiry-policy">
      <h1>{inquiryCopy.privacy}</h1>
      {studio.privacy.summary && <p>{studio.privacy.summary}</p>}
      {studio.mode === 'demo' ? (
        <>
          <p>Формата за запитване е демонстрационна. Въведените име, телефон и имейл се проверяват в браузъра само за тази симулация. Сайтът не ги изпраща и не ги записва.</p>
          <p>Използвай примерни данни. {inquiryCopy.noBooking}</p>
          <p>При посещение хостингът може да обработва технически данни, например IP адрес, време и заявена страница. При защитен достъп платформата може да използва бисквитка за удостоверяване на сесията. Това е отделно от въведеното във формата.</p>
        </>
      ) : policy ? (
        <dl>
          <dt>Администратор</dt><dd>{policy.controller}</dd>
          <dt>Контакт за поверителност</dt><dd><a href={`mailto:${policy.contactEmail}`}>{policy.contactEmail}</a></dd>
          <dt>Данни при запитване</dt><dd>За онлайн запитване са нужни име, телефон и имейл. При изпращане се обработват и избраната услуга или пакет, размерът на автомобила, когато е приложим, ориентировъчната цена и данни за проследяване на запитването.</dd>
          <dt>Потвърждение по имейл</dt><dd>След записване на запитването използваме въведения имейл, за да изпратим потвърждение за получаване. Записваме техническия статус на изпращането. Съобщението не потвърждава резервация.</dd>
          <dt>Цел на обработването</dt><dd>{policy.purpose}</dd>
          <dt>Основание</dt><dd>{policy.legalBasis}</dd>
          <dt>Срок на съхранение</dt><dd>{policy.retention}</dd>
          <dt>Получатели на данните</dt><dd>{policy.recipients}</dd>
          <dt>Права</dt><dd>{policy.rights}</dd>
          {additionalDisclosures.filter(({ description }) => description?.trim()).map(({ term, description }) => (
            <Fragment key={term}><dt>{term}</dt><dd>{description}</dd></Fragment>
          ))}
        </dl>
      ) : <p>Информацията за обработването на запитвания се подготвя. Онлайн запитванията са недостъпни.</p>}
      <a href={`/#${inquiryAnchor}`}>Обратно към формата за запитване</a>
    </main>
  )
}
