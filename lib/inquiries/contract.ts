import type { VehicleSize } from '../../data/studio'
import type { ContactField } from './contact'

export const inquiryPath = '/api/inquiries'

export interface InquiryPayload {
  id: string
  name: string
  phone: string
  email?: string
  serviceId: string
  vehicleSize?: VehicleSize
  token: string
  website?: string
  privacyAcknowledged?: boolean
}

export type InquiryCode = keyof typeof inquiryMessages

export interface InquiryResult {
  code: InquiryCode
  message: string
  id?: string
  errors?: Partial<Record<ContactField | 'selection' | 'privacyAcknowledged', string>>
}

export const inquiryMessages = {
  accepted: 'Запитването е получено. То не представлява резервация.',
  pending: 'Все още не можем да потвърдим записа. Провери отново или се свържи със студиото с посочения номер на запитване.',
  invalid: 'Провери полетата и избраната услуга.',
  malformed: 'Запитването е в невалиден формат.',
  too_large: 'Запитването надвишава допустимия размер.',
  unsupported: 'Неподдържан формат на запитването.',
  forbidden: 'Запитването не е разрешено.',
  challenge: 'Потвърди проверката срещу спам и опитай отново.',
  conflict: 'Този номер на запитване е свързан с други данни. Свържи се със студиото.',
  rate_limited: 'Твърде много опити. Изчакай и опитай отново.',
  unavailable: 'Услугата е временно недостъпна. Опитай отново след малко или се свържи със студиото.',
  disabled: 'Онлайн запитванията не са активни.',
} as const
