import {
  Droplets, Flame, Grid3x3, Hammer, House, PaintRoller, Truck, WashingMachine, Wrench, Zap, type LucideIcon,
} from 'lucide-react'
import type { Category } from '../../../shared/constants.ts'

const ICONS: Record<Category, LucideIcon> = {
  Plumbing: Droplets,
  Electrical: Zap,
  Painting: PaintRoller,
  Carpentry: Hammer,
  Tiling: Grid3x3,
  Heating: Flame,
  Roofing: House,
  'Appliance repair': WashingMachine,
  Moving: Truck,
  Other: Wrench,
}

function CategoryIcon({ category, className = 'size-5' }: { category: Category; className?: string }) {
  const Icon = ICONS[category]
  return <Icon aria-hidden className={className} />
}

export default CategoryIcon
