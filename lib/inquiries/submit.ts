import 'server-only'
import { inquiryGroups, unsureChoice } from '../../config/inquiry'
import { getQuote, packages, serviceCategories, sizes, defaultVehicleSize, type VehicleSize } from '../../data/studio'
import type { InquiryPayload } from './contract'

export interface Lead {
  id: string
  savedAt: string
  localTime: string
  name: string
  phone: string
  category: string
  serviceId: string
  serviceName: string
  vehicleSize?: VehicleSize
  vehicleLabel: string
  quote: string
  priced: boolean
}

export type LeadIdentity = Pick<Lead, 'id' | 'name' | 'phone' | 'serviceId' | 'vehicleSize'>
export type AppendResult = 'saved' | 'rejected' | 'unknown'

export interface InquirySheets {
  find: (id: string, signal: AbortSignal) => Promise<Lead | undefined>
  append: (lead: Lead, signal: AbortSignal) => Promise<AppendResult>
  markNotified: (lead: Lead, providerId: string, signal: AbortSignal) => Promise<void>
}

export interface InquiryProviders {
  sheets: InquirySheets
  notify: (lead: Lead, signal: AbortSignal) => Promise<string | undefined>
  log: (event: 'sheets-read' | 'sheets-write' | 'sheets-ambiguous' | 'sheets-unconfirmed' | 'notification' | 'notification-status') => void
}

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

function matches(saved: LeadIdentity, inquiry: LeadIdentity) {
  return saved.id === inquiry.id && saved.name === inquiry.name && saved.phone === inquiry.phone
    && saved.serviceId === inquiry.serviceId && saved.vehicleSize === inquiry.vehicleSize
}

type Outcome = 'accepted' | 'created' | 'pending' | 'conflict' | 'unavailable'

export async function processInquiry(
  inquiry: Pick<InquiryPayload, 'id' | 'name' | 'phone' | 'serviceId' | 'vehicleSize'>,
  selection: Selection | undefined,
  operation: 'submit' | 'receipt',
  providers: InquiryProviders,
  signal: AbortSignal,
  now = new Date(),
): Promise<Outcome> {
  const { sheets, notify, log } = providers
  let existing: LeadIdentity | undefined
  try {
    existing = await sheets.find(inquiry.id, signal)
  } catch {
    log('sheets-read')
    return operation === 'receipt' ? 'pending' : 'unavailable'
  }
  if (existing) return matches(existing, inquiry) ? 'accepted' : 'conflict'
  if (operation === 'receipt') return 'pending'
  if (!selection || signal.aborted) return 'unavailable'

  const lead: Lead = { ...inquiry, ...selection, savedAt: now.toISOString(), localTime: sofiaTime.format(now) }
  let outcome: AppendResult = 'unknown'
  try {
    outcome = await sheets.append(lead, signal)
  } catch {
    // At this point an append might have reached Sheets.
  }
  if (outcome === 'rejected') {
    log('sheets-write')
    return 'unavailable'
  }
  if (outcome === 'unknown') log('sheets-ambiguous')

  let canonical: Lead | undefined
  try {
    canonical = await sheets.find(inquiry.id, signal)
  } catch {
    log('sheets-read')
  }
  if (!canonical) {
    if (outcome === 'saved') log('sheets-unconfirmed')
    return 'pending'
  }
  if (!matches(canonical, inquiry)) return 'conflict'

  if (!signal.aborted) {
    try {
      const providerId = await notify(canonical, signal)
      if (providerId) {
        try {
          await sheets.markNotified(canonical, providerId, signal)
        } catch {
          log('notification-status')
        }
      } else {
        log('notification')
      }
    } catch {
      log('notification')
    }
  }
  return 'created'
}
