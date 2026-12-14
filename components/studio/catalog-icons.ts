import { Armchair, CarFront, CircleDot, Droplet, Shield, ShieldCheck, SlidersHorizontal, Sparkles, type LucideIcon } from 'lucide-react'
import type { CatalogIcon } from '@/data/studio'

export const catalogIcons: Record<CatalogIcon, LucideIcon> = {
  seat: Armchair,
  car: CarFront,
  paint: CircleDot,
  shield: Shield,
  'shield-check': ShieldCheck,
  extras: SlidersHorizontal,
  drop: Droplet,
  sparkles: Sparkles,
}
