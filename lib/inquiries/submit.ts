import 'server-only'
import { inquiryGroups, unsureChoice } from '../../config/inquiry'
import { getQuote, packages, serviceCategories, sizes, defaultVehicleSize, type VehicleSize } from '../../data/studio'

export interface Lead {
  id: string
  savedAt: string
  localTime: string
  name: string
  phone: string
  email: string
  category: string
  serviceId: string
  serviceName: string
  vehicleSize?: VehicleSize
  vehicleLabel: string
  quote: string
  priced: boolean
}

export type LeadIdentity = Pick<Lead, 'id' | 'name' | 'phone' | 'serviceId' | 'vehicleSize'> & { email?: string }
export type InquiryCommand =
  | { operation: 'submit'; inquiry: Lead }
  | { operation: 'receipt'; inquiry: LeadIdentity }

export type InquiryOutcome = 'accepted' | 'created' | 'pending' | 'conflict' | 'unavailable'
export type StoreInquiry = (command: InquiryCommand, signal: AbortSignal) => Promise<InquiryOutcome>

const sofiaTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Sofia',
  dateStyle: 'short',
  timeStyle: 'medium',
})

type Selection = Pick<Lead, 'category' | 'serviceName' | 'vehicleLabel' | 'quote' | 'priced'>

export function resolveSelection(serviceId: string, vehicleSize?: VehicleSize): Selection | undefined {
  const size = sizes.find(({ id }) => id === vehicleSize)
  if (serviceId === unsureChoice.id) {
    return vehicleSize === undefined ? {
      category: 'Оглед', serviceName: unsureChoice.name, vehicleLabel: '',
      quote: getQuote(serviceId, defaultVehicleSize).price, priced: false,
    } : undefined
  }

  const group = inquiryGroups.find(({ choices }) => choices.some(({ id }) => id === serviceId))
  const choice = group?.choices.find(({ id }) => id === serviceId)
  if (!group || !choice || (choice.package ? !size : vehicleSize !== undefined)) return

  const priced = packages.some(({ id }) => id === serviceId)
    || serviceCategories.some(({ services }) => services.some(({ id, from }) => id === serviceId && from !== undefined))
  return {
    category: group.name,
    serviceName: choice.name,
    vehicleLabel: size?.label ?? '',
    quote: getQuote(serviceId, size?.id ?? defaultVehicleSize).price,
    priced,
  }
}

export function createLead(inquiry: LeadIdentity & { email: string }, selection: Selection, now = new Date()): Lead {
  return { ...inquiry, ...selection, savedAt: now.toISOString(), localTime: sofiaTime.format(now) }
}
