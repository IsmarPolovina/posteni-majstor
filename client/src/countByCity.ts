import type { City } from '../../shared/constants.ts'
import type { HandymanSummary } from '../../shared/types.ts'

export function countByCity(handymen: HandymanSummary[]) {
  const counts: Partial<Record<City, number>> = {}
  for (const { city } of handymen) counts[city] = (counts[city] ?? 0) + 1
  return counts
}
