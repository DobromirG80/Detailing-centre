'use client'

import { Armchair, Check, ChevronDown, CircleHelp, Layers } from 'lucide-react'
import { inquiryGroups, unsureChoice, type InquiryChoice } from '@/config/inquiry'
import { inquiryCopy } from '@/config/site'
import { getQuote } from '@/data/studio'
import { catalogIcons } from './catalog-icons'
import { useInquiry } from './inquiry-context'

function choiceIcon(choice: InquiryChoice) {
  if (choice.id === unsureChoice.id) return CircleHelp
  return choice.icon ? catalogIcons[choice.icon] : choice.package ? Layers : Armchair
}

export function InquirySelector() {
  const { size, groupId, choice, expanded, toggleExpanded, selectGroup, selectChoice } = useInquiry()
  const group = inquiryGroups.find(({ id }) => id === groupId)
  const choices = [...(group?.choices ?? []), unsureChoice]
  const SelectedIcon = choiceIcon(choice)

  return (
    <>
      {inquiryGroups.length > 0 && (
        <fieldset className="inquiry-categories">
          <legend className="inquiry-label">{inquiryCopy.categories}</legend>
          <div className="inquiry-category-grid">
            {inquiryGroups.map((entry) => {
              const Icon = entry.icon ? catalogIcons[entry.icon] : Layers
              const selected = entry.id === groupId
              return (
                <label key={entry.id} className="inquiry-category" data-selected={selected}>
                  <input className="sr-only" type="radio" name="inquiry-category" checked={selected} onChange={() => selectGroup(entry.id)} />
                  <Icon aria-hidden="true" />
                  <span>{entry.name}</span>
                  {selected && <Check className="inquiry-check" aria-hidden="true" />}
                </label>
              )
            })}
          </div>
        </fieldset>
      )}
      <div className="inquiry-selector">
        <span className="inquiry-label" id="inquiry-selector-label">{inquiryCopy.service}</span>
        <button type="button" className="inquiry-disclosure" aria-expanded={expanded} aria-controls="inquiry-service-options"
          aria-labelledby="inquiry-selector-label inquiry-selection-name inquiry-selection-price" onClick={toggleExpanded}>
          <span className="inquiry-choice-icon"><SelectedIcon aria-hidden="true" /></span>
          <span className="inquiry-choice-copy">
            <strong id="inquiry-selection-name">{choice.name}</strong>{' '}
            <small id="inquiry-selection-price" className="inquiry-quote">{getQuote(choice.id, size).price}</small>
          </span>
          <ChevronDown className="inquiry-chevron" aria-hidden="true" />
        </button>
        <div id="inquiry-service-options" hidden={!expanded} className="inquiry-options">
          <fieldset>
            <legend className="inquiry-options-legend">{group ? `${group.name} / ${inquiryCopy.chooseService}` : inquiryCopy.chooseService}</legend>
            <div className="inquiry-service-list">
              {choices.map((entry) => {
                const Icon = choiceIcon(entry)
                const selected = entry.id === choice.id
                return (
                  <label key={entry.id} className="inquiry-service" data-selected={selected}>
                    <input className="sr-only" type="radio" name="inquiry-service" checked={selected} onChange={() => selectChoice(entry.id)} />
                    <span className="inquiry-choice-icon"><Icon aria-hidden="true" /></span>
                    <span className="inquiry-choice-copy">
                      <strong>{entry.name}</strong>
                      {entry.description && <small>{entry.description}</small>}
                    </span>
                    <span className="inquiry-quote">{getQuote(entry.id, size).price}{selected && <Check aria-hidden="true" />}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        </div>
      </div>
    </>
  )
}
