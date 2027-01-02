import { start } from './viewer'
import { flaine } from './flaine'

export function show(picker, view, icons) {
  return start(picker, view, icons, flaine)
}
