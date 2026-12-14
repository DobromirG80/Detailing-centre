import { inquiryCopy } from '../../config/site'

export const contactLimits = { name: 100, phone: 28, email: 254 }
export const turnstileAction = 'studio_inquiry'
export type ContactField = 'name' | 'phone' | 'email'

export function normalizeContact(name: string, phone: string) {
  const cleanName = name.normalize('NFC').trim().replace(/ +/g, ' ')
  const cleanPhone = phone.trim()
  const digits = cleanPhone.replace(/\D/g, '')
  const errors: Partial<Record<ContactField, string>> = {}

  // Allow Unicode letters, marks, spaces and conventional name punctuation.
  if (name.length > contactLimits.name || !/^[\p{L}\p{M}][\p{L}\p{M} .’'\-]*$/u.test(cleanName)
    || /[\p{Cc}\p{Cf}]/u.test(name) || (cleanName.match(/\p{L}/gu)?.length ?? 0) < 2) {
    errors.name = inquiryCopy.nameError
  }
  if (phone.length > contactLimits.phone || !/^\+?[0-9 ()-]+$/.test(cleanPhone)
    || /[\p{Cc}\p{Cf}]/u.test(phone) || digits.length < 7 || digits.length > 15) {
    errors.phone = inquiryCopy.phoneError
  }

  return { name: cleanName, phone: (cleanPhone.startsWith('+') ? '+' : '') + digits, errors }
}

// Conservative single-mailbox format, shared by the client and the inquiry route.
export function normalizeInquiryEmail(value: string) {
  if (value.length > contactLimits.email || /[\p{Cc}\p{Cf}]/u.test(value)) return
  const email = value.trim()
  const [local, domain, extra] = email.split('@')
  if (extra !== undefined || !domain || local.length > 64
    || !/^[a-z0-9_+'%=-]+(?:\.[a-z0-9_+'%=-]+)*$/i.test(local)
    || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain)) return
  return `${local}@${domain.toLowerCase()}`
}
