'use client'

import { createContext, useContext, useState, type MouseEvent, type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { inquiryGroups, initialInquiryChoice, initialInquiryGroup, unsureChoice, type InquiryChoice } from '@/config/inquiry'
import { inquiryAnchor } from '@/config/sections'
import { studio } from '@/config/site'
import { defaultVehicleSize, type VehicleSize } from '@/data/studio'

const inquiryHash = `#${inquiryAnchor}`
export const inquiryFormHeadingId = 'inquiry-form-title'

interface InquiryState {
  size: VehicleSize
  setSize: (size: VehicleSize) => void
  groupId: string
  choice: InquiryChoice
  expanded: boolean
  toggleExpanded: () => void
  selectGroup: (id: string) => void
  selectChoice: (id: string) => void
  preselect: (id: string) => void
}

const InquiryContext = createContext<InquiryState | null>(null)

export function useInquiry() {
  const state = useContext(InquiryContext)
  if (!state) throw new Error('Липсва контекстът на запитването.')
  return state
}

export function InquiryProvider({ children }: { children: ReactNode }) {
  const [size, setSize] = useState<VehicleSize>(defaultVehicleSize)
  const [groupId, setGroupId] = useState(initialInquiryGroup)
  const [selections, setSelections] = useState<Record<string, string>>({ [initialInquiryGroup]: initialInquiryChoice.id })
  const [expanded, setExpanded] = useState(true)
  const group = inquiryGroups.find((entry) => entry.id === groupId)
  const selected = selections[groupId]
  const choice = selected === unsureChoice.id
    ? unsureChoice
    : group?.choices.find((entry) => entry.id === selected) ?? group?.choices[0] ?? unsureChoice

  function selectGroup(id: string) {
    setGroupId(id)
    setExpanded(true)
  }

  function selectChoice(id: string) {
    setSelections((previous) => ({ ...previous, [groupId]: id }))
  }

  function preselect(id: string) {
    const target = inquiryGroups.find((entry) => entry.choices.some((item) => item.id === id))
    if (target) {
      selectGroup(target.id)
      setSelections((previous) => ({ ...previous, [target.id]: id }))
    }
  }

  return (
    <InquiryContext.Provider value={{
      size, setSize, groupId, choice, expanded, selectGroup, selectChoice, preselect,
      toggleExpanded: () => setExpanded((previous) => !previous),
    }}>
      {children}
    </InquiryContext.Provider>
  )
}

interface InquiryLinkProps {
  choiceId?: string
  choiceName?: string
  compact?: boolean
  outline?: boolean
  inline?: boolean
  className?: string
  onNavigate?: () => void
}

export function InquiryLink({ choiceId, choiceName, compact, outline, inline, className, onNavigate }: InquiryLinkProps) {
  const { preselect } = useInquiry()

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const section = document.getElementById(inquiryAnchor)
    if (!section) return

    event.preventDefault()
    if (choiceId) preselect(choiceId)
    onNavigate?.()
    if (window.location.hash !== inquiryHash) window.history.pushState(null, '', inquiryHash)
    document.getElementById(inquiryFormHeadingId)?.focus({ preventScroll: true })
    section.scrollIntoView({ block: 'start' })
  }

  return (
    <a href={inquiryHash} onClick={navigate} data-inquiry-choice={choiceId ?? 'general'}
      aria-label={choiceName ? `${choiceName} — ${studio.cta}` : undefined}
      className={inline ? 'service-inquiry-link' : buttonVariants({
        size: 'lg',
        variant: outline ? 'outline' : 'default',
        className: ['request-button', compact && 'request-compact', outline && 'request-outline', className],
      })}>
      {inline ? choiceName : studio.cta}<ArrowUpRight data-icon="inline-end" aria-hidden="true" />
    </a>
  )
}
