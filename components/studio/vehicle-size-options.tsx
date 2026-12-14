'use client'

import { Car, CarFront, Van } from 'lucide-react'
import { FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { sizes } from '@/data/studio'
import { studio } from '@/config/site'
import { useInquiry } from './inquiry-context'

const carIcons = { small: CarFront, medium: Car, large: Van }

export function VehicleSizeOptions({ prefix }: { prefix: string }) {
  const { size, setSize } = useInquiry()
  const legendId = `${prefix}-legend`
  return (
    <FieldSet className="size-fieldset">
      <FieldLegend id={legendId} className="size-legend">{studio.sizeLabel}</FieldLegend>
      <RadioGroup value={size} onValueChange={(value) => {
        const next = sizes.find(({ id }) => id === value)
        if (next) setSize(next.id)
      }} aria-labelledby={legendId} className="size-options">
        {sizes.map((option) => {
          const Icon = carIcons[option.id]
          const id = `${prefix}-${option.id}`
          return (
            <FieldLabel className="size-option" key={option.id} htmlFor={id} data-selected={option.id === size}>
              <RadioGroupItem id={id} value={option.id} aria-label={option.label} className="size-radio" />
              <Icon className="vehicle-icon" aria-hidden="true" />
              <span className="size-text" aria-hidden="true"><strong>{option.name}</strong><span>{option.kind}</span></span>
            </FieldLabel>
          )
        })}
      </RadioGroup>
    </FieldSet>
  )
}
