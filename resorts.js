// Only thumbnails and names are needed before the user chooses a resort.
export const asset = (path) =>
  window.areAssets?.[path] ?? import.meta.env.BASE_URL + path.slice(1)
const catalog = [
  {
    id: 'are',
    region: 'are',
    name: 'Åre',
    location: 'Åre valley · Sweden',
    presets: [0, 1],
  },
  {
    id: 'bjornen',
    region: 'are',
    name: 'Björnen',
    location: 'Åre valley · Sweden',
    presets: [2],
  },
  {
    id: 'duved',
    region: 'are',
    name: 'Duved & Tegefjäll',
    location: 'Åre valley · Sweden',
    presets: [3, 4],
  },
  {
    id: 'flaine',
    region: 'flaine',
    name: 'Flaine',
    location: 'Grand Massif · France',
    presets: [0, 1, 2, 3, 4, 12, 13, 14],
  },
]

export function readPreference(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

export function writePreference(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be disabled or full. Keep the current session usable.
  }
}

const lastResort = 'are3d.lastResort'

export function createResortPicker(svg) {
  const resorts = catalog.filter(
    ({ region }) =>
      !window.offlineRegion ||
      window.offlineRegion === 'both' ||
      window.offlineRegion === region,
  )
  const dialog = document.getElementById('resortPicker')
  const brand = document.getElementById('brand')
  const close = document.getElementById('closePicker')
  const list = document.getElementById('resortList')
  let current
  function choose() {
    close.hidden = !current
    dialog.oncancel = (e) => {
      if (!current) e.preventDefault()
    }
    dialog.returnValue = ''
    list.innerHTML = resorts
      .map(({ id, name, location, presets, region }) => {
        const active = id === current?.id
        const src = asset(
          (region === 'are' ? '/' : '/flaine/') + 'view' + presets[0] + '.jpg',
        )
        return `<button value="${id}" data-resort="${id}" aria-current="${active}">
          <img alt="" src="${src}"><span>${name}<small>${location}</small></span>
          ${active ? svg.Check : svg.ChevronRight}
        </button>`
      })
      .join('')
    dialog.showModal()
    list.querySelector('[aria-current=true]')?.focus()
    return new Promise((resolve) => {
      dialog.onclose = () => {
        const chosen = resorts.find(
          (resort) => resort.id === dialog.returnValue,
        )
        resolve(chosen)
      }
    })
  }

  // A new document releases the previous scene and all its WebGL resources.
  // A transient URL parameter also works when storage is disabled.
  function navigate(id) {
    const url = new URL(location.href)
    url.searchParams.set('resort', id)
    location.replace(url)
  }
  async function initialView() {
    const url = new URL(location.href)
    const target = url.searchParams.get('resort')
    const saved = readPreference(lastResort)
    let resort = resorts.find((r) => r.id === (target ?? saved?.id))
    if (!resort) {
      const loading = document.getElementById('loading')
      loading.classList.add('choosing')
      loading.style.backgroundImage = 'url("' + asset('/resorts.jpg') + '")'
      resort = await choose()
      loading.classList.remove('choosing')
      loading.style.backgroundImage = ''
    }
    const view =
      !target && resort.id === saved?.id && resort.presets.includes(saved.view)
        ? saved.view
        : resort.presets[0]
    return { resort, view }
  }
  function remember(map, view) {
    const resort = resorts.find(
      (r) => r.region === map.id && r.presets.includes(view),
    )
    if (!resort) return
    current = resort
    const label =
      view === 0 || map.id === 'flaine' ? resort.name : map.views[view][0]
    brand.querySelector('strong').textContent = label
    brand.querySelector('small').innerHTML =
      '<i></i>' + map.country.toUpperCase()
    brand.dataset.country = map.country
    brand.setAttribute('aria-label', label + ' · Change ski resort')
    document.title = label + ' · 3D Ski Map'
    writePreference(lastResort, { id: resort.id, view })
    const url = new URL(location.href)
    if (url.searchParams.has('resort')) {
      url.searchParams.delete('resort')
      history.replaceState(null, '', url)
    }
  }
  return { choose, initialView, remember, navigate, dialog }
}
