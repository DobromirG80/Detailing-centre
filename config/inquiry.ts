import { activePackages, activeServices } from './sections'
import { inquiryCopy, studio } from './site'
import type { CatalogIcon } from '../data/studio'

export interface InquiryChoice {
  id: string
  name: string
  description: string
  icon?: CatalogIcon
  package?: true
}

interface InquiryGroup {
  id: string
  name: string
  icon?: CatalogIcon
  choices: InquiryChoice[]
}

export const inquiryGroups: InquiryGroup[] = [
  ...(activePackages.length ? [{
    id: 'packages',
    name: inquiryCopy.packages,
    choices: activePackages.map((pack): InquiryChoice => ({
      id: pack.id, name: pack.name, description: `${pack.category} · ${pack.duration}`, icon: pack.icon, package: true,
    })),
  }] : []),
  ...activeServices.map((group) => ({
    id: group.id,
    name: group.name,
    icon: group.icon,
    choices: group.services.map((service) => ({
      id: service.id,
      name: service.name,
      description: [service.description ?? service.note, service.duration].filter(Boolean).join(' · '),
      icon: service.icon ?? group.icon,
    })),
  })),
]

export const unsureChoice: InquiryChoice = {
  id: 'unsure', name: inquiryCopy.unsure, description: inquiryCopy.unsureDescription,
}

const { groupId, serviceId } = studio.inquiry.defaultSelection
const configuredGroup = inquiryGroups.find((group) => group.id === groupId)
export const initialInquiryGroup = configuredGroup?.id ?? inquiryGroups[0]?.id ?? ''
export const initialInquiryChoice = configuredGroup?.choices.find((choice) => choice.id === serviceId) ?? unsureChoice
