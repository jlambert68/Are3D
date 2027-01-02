import '@fontsource-variable/inter'
import './style.css'
import { createResortPicker } from './resorts'
import {
  createElement,
  Camera,
  Search,
  Layers,
  Bookmark,
  Info,
  LocateFixed,
  Plus,
  Minus,
  Maximize,
  MountainSnow,
  CableCar,
  Utensils,
  ChevronDown,
  ChevronRight,
  Mountain,
  SlidersHorizontal,
  Hotel,
  TreePine,
  ShoppingBag,
  Signpost,
  Route,
  Spline,
  X,
  Check,
  Building2,
  MapPin,
  Tags,
  ArrowUpRight,
} from 'lucide'
const icons = {
  Camera,
  Search,
  Layers,
  Bookmark,
  Info,
  LocateFixed,
  Plus,
  Minus,
  Maximize,
  Slopes: MountainSnow,
  Lifts: CableCar,
  Dining: Utensils,
  Peaks: Mountain,
  More: SlidersHorizontal,
  Lodging: Hotel,
  Shops: ShoppingBag,
  Services: Signpost,
  OffPiste: Spline,
  Trails: Route,
  trees: TreePine,
  buildings: Building2,
  labels: Tags,
  MapPin,
  X,
  Check,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
}
const $ = (id) => document.getElementById(id)
const svg = Object.fromEntries(
  Object.entries(icons).map(([k, icon]) => [k, createElement(icon).outerHTML]),
)
document
  .querySelectorAll('[data-icon]')
  .forEach((n) => (n.outerHTML = svg[n.dataset.icon]))

const picker = createResortPicker(svg)
function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = url
    script.onload = () => {
      script.remove()
      resolve()
    }
    script.onerror = () => {
      script.remove()
      reject(Error('Failed to load ' + url))
    }
    document.head.append(script)
  })
}
async function loadRegion(region) {
  if (window.offlineRegion) {
    // Classic scripts also work on file:// with no local web server.
    if (window.offlineRegion === 'both')
      await loadScript('./regions/' + region + '.js')
    const src = window.areAssets['/viewer.js']
    await loadScript(src)
    URL.revokeObjectURL(src)
    return window.SkiRegion
  }
  return region === 'are' ? import('./are-view') : import('./flaine-view')
}
async function start() {
  const { resort, view } = await picker.initialView()
  $('loading').querySelector('span').textContent =
    'Loading ' + resort.name + '…'
  const { show } = await loadRegion(resort.region)
  await show(picker, view, svg)
}
start().catch((e) => {
  console.error(e)
  const loading = $('loading')
  loading.innerHTML =
    '<span>Could not load the 3D map. Check your connection and WebGL.</span><button>Retry</button><button>Choose a resort</button>'
  if (window.offlineRegion === 'both')
    loading.querySelector('span').textContent =
      'Could not load this map. Keep the regions folder beside Are3D.html and check WebGL support.'
  loading.querySelector('button').onclick = () => location.reload()
  loading.lastElementChild.onclick = () => picker.navigate('choose')
})
