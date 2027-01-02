import { start } from './viewer'
import { are } from './are'
import { installTour } from './tour'
import { home, makeRoute } from './tour-route'

export function show(picker, view, icons) {
  return start(picker, view, icons, are, { home, makeRoute, installTour })
}
