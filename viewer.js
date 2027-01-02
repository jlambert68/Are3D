import { readPreference, writePreference, asset } from './resorts'
import { profileHTML, mountProfile } from './profile'
import { makeMap, colors } from './scene'
const $ = (id) => document.getElementById(id)
const escape = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const cats = [
  'Slopes',
  'Lifts',
  'Dining',
  'OffPiste',
  'Trails',
  'Lodging',
  'Shops',
  'Services',
  'Peaks',
]
const names = {
  Dining: 'Restaurants',
  OffPiste: 'Off-piste routes',
  Trails: 'Trails & links',
  Lodging: 'Accommodation',
  trees: 'Trees',
  buildings: 'Buildings',
  labels: 'Map labels',
}
const name = (k) => names[k] || k
const opts = { trees: true, buildings: true, labels: true }
const enabled = new Set(['Slopes', 'Lifts', 'Dining', 'Peaks'])
const levels = new Set(Object.keys(colors))
const normalize = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f\s_:.'’–-]/g, '')
const panel = $('panel'),
  query = $('query')
let scenic = false,
  previousArea = 0
let startTour
let map,
  section = '',
  chosen = null,
  area = 0,
  zone = '',
  subtype = '',
  results = []
let config, views, saved
let picker, svg, home
// Preserve bookmarks created when freeride routes were listed under Trails.
const oldId = (f) =>
  [f.cat === 'OffPiste' ? 'Trails' : f.cat, f.ref, f.name, f.paths[0][0]].join(
    '|',
  )
const id = (f) => f.uid ?? oldId(f)
const offPisteNote = () =>
  config.offPiste
    ? '<div class="off-note">Approximate descent sections only. Access, return routes and current hazards are omitted. Do not use for navigation. <a href="https://meteofrance.com/meteo-montagne/alpes-du-nord/risques-avalanche" target="_blank" rel="noopener">Météo-France avalanche bulletins ↗</a></div>'
    : '<div class="off-note">Mapped routes only. No live snow or avalanche conditions. Do not use for navigation.</div>'
function routeSource(f) {
  if (!f.guide) return ''
  if (f.guide.route) {
    const id = Number(f.guide.route)
    return `<div class="route-source">Adapted from <a href="https://www.camptocamp.org/routes/${id}/fr" target="_blank" rel="noopener">Camptocamp</a> · <a href="https://www.camptocamp.org/routes/history/${id}/fr" target="_blank" rel="noopener">Contributors</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a></div>`
  }
  const url =
    'https://www.freeride.se/skidorter/are/offpist/' +
    encodeURIComponent(f.guide.slug) +
    '/'
  return `<div class="route-source" lang="sv">Ungefärlig åklinje · <a href="${url}" target="_blank" rel="noopener">Freeride</a> anger ${Number(f.guide.drop)} m fallhöjd. Profilen beräknas från terrängmodellen. <a href="https://www.lavinprognoser.se/oversikt-alla-omraden/sodra_jamtlandsfjallen/" target="_blank" rel="noopener">Lavinprognos ↗</a></div>`
}
const category = (f) => name(f.cat)
const eligible = (f) =>
  enabled.has(f.cat) && (f.cat !== 'Slopes' || levels.has(f.level))
const toggle = (set, key) => (set.has(key) ? set.delete(key) : set.add(key))
const matches = (f) => !zone || f.zone === zone || f.group === zone
const isList = () =>
  cats.includes(section) || ['search', 'saved'].includes(section)
const grade = (f) =>
  f.level
    ? '<i class="dot" style="background:' + colors[f.level] + '"></i>'
    : ''
const kind = (f) =>
  ({
    platter: 'Button lift',
    chair_lift: 'Chairlift',
    magic_carpet: 'Conveyor belt',
    nordic: 'Cross-country',
    freeride: 'Off-piste',
    skitour: 'Ski touring',
    downhill: 'Ski link',
    't-bar': 'T-bar',
  })[f.kind] || f.kind.replaceAll('_', ' ')
const desc = (f) =>
  [
    f.level && f.level !== 'Other' ? f.level : kind(f),
    f.group || f.zone,
    f.areaOnly && 'Area only',
    f.cat === 'OffPiste' &&
      (f.approx ? '≈ ' : '') + (f.length / 1000).toFixed(2) + ' km',
  ]
    .filter(Boolean)
    .join(' · ')
const label = (f) => escape((f.ref ? f.ref + ' · ' : '') + f.name)
let branch = 0,
  profile,
  profileSample
// Reproject the selected line only when the camera or selection changes.
let screenPath = []
$('map').addEventListener('pointermove', (e) => {
  if (!profile || e.buttons || e.pointerType !== 'mouse') return
  let best = 14 ** 2,
    match = -1
  screenPath.forEach((point, i) => {
    if (!point) return
    const dist = (point[0] - e.clientX) ** 2 + (point[1] - e.clientY) ** 2
    if (dist < best) {
      best = dist
      match = i
    }
  })
  if (match >= 0) profile.pick(match)
})
function positionIndicator() {
  if (!profile || !profileSample) return
  const xy = map.project(profileSample.point)
  profile.marker.hidden = !xy
  if (xy) {
    profile.marker.style.left = xy[0] + 'px'
    profile.marker.style.top = xy[1] + 'px'
  }
}
function update() {
  map.update(
    (f) => (isList() ? results.includes(f) : eligible(f)),
    chosen,
    { ...opts, scenic, offPisteList: section === 'OffPiste' },
    branch,
  )
  document
    .querySelectorAll('#filters button')
    .forEach((b) => b.classList.toggle('active', b.dataset.cat === section))
  for (const k of ['layers', 'saved', 'info'])
    $(k).classList.toggle('active', section === k)
  $('clear').innerHTML = query.value ? svg.X : '/'
}
function open(key = '') {
  if (section === key && key !== 'search' && key !== 'detail') key = ''
  section = key
  if (key !== 'search') {
    query.value = ''
    query.blur()
  }
  if (key !== 'detail') chosen = null
  zone = ''
  subtype = ''
  render()
}
function select(f, location) {
  if (!f) {
    open()
    return
  }
  const current = f === chosen
  branch = 0
  let closest,
    dist = Infinity
  if (location && f.profiles)
    f.profiles.forEach(({ samples }, j) =>
      samples.forEach((s, i) => {
        const d = s.point.distanceToSquared(location)
        if (d < dist) {
          dist = d
          branch = j
          closest = i
        }
      }),
    )
  const samePart =
    current && profile && branch === Number($('branch')?.value ?? 0)
  chosen = f
  if (!samePart) open('detail')
  if (closest !== undefined) profile.choose(branch, closest)
  if (!samePart) map.focus(f, branch)
}
function render() {
  profile?.marker.remove()
  profile = null
  screenPath = []
  profileSample = null
  panel.classList.toggle('off-list', section === 'OffPiste')
  panel.hidden = !section
  panel.classList.toggle('right', ['layers', 'saved', 'info'].includes(section))
  if (!section) {
    update()
    return
  }
  const title =
    {
      layers: 'Map layers',
      search: 'Explore ' + config.name,
      detail:
        chosen?.cat === 'Slopes'
          ? config.profileLanguage === 'sv'
            ? 'Nedfart'
            : 'Piste'
          : chosen
            ? category(chosen)
            : '',
      saved: 'Saved places',
      info: 'About this map',
      More: 'More places',
    }[section] || name(section)
  let html =
    '<div class="heading"><strong>' +
    title +
    '</strong><button title="Close" data-action="close">' +
    svg.X +
    '</button></div>'
  const row = (k) =>
    '<div class="row"><button data-cat="' +
    k +
    '">' +
    (k === 'OffPiste' ? '<i class="off-swatch"></i>' : svg[k]) +
    name(k) +
    ' <small>' +
    map.features.filter((f) => f.cat === k).length +
    '</small>' +
    svg.ChevronRight +
    '</button><button role="switch" aria-label="' +
    name(k) +
    '" aria-checked="' +
    enabled.has(k) +
    '" data-switch="' +
    k +
    '"></button></div>'
  if (isList()) {
    if (section === 'Slopes') {
      html +=
        '<div class="grades">' +
        Object.entries(colors)
          .map(
            ([key, color]) =>
              '<button data-grade="' +
              key +
              '" aria-pressed="' +
              levels.has(key) +
              '"><i class="dot" style="background:' +
              color +
              '"></i>' +
              key +
              '</button>',
          )
          .join('') +
        '</div>'
    }
    const q = normalize(query.value)
    results = map.features
      .filter((f) => {
        if (section === 'saved') return saved.has(id(f))
        if (section === 'search')
          return normalize(
            [
              f.ref,
              f.name,
              ...(f.aliases ?? []),
              f.cat === 'Dining' ? 'food dining restaurants' : '',
              f.cat === 'Slopes' ? 'piste ski run slope' : '',
              f.cat === 'Lifts' ? 'lift remontée' : '',
              kind(f),
              f.kind,
              f.cat,
              category(f),
              f.zone,
              f.group,
              f.level,
            ].join(' '),
          ).includes(q)
        return (
          section === f.cat && (section !== 'Slopes' || levels.has(f.level))
        )
      })
      .sort(
        (a, b) =>
          Number(normalize(b.name) === q) - Number(normalize(a.name) === q) ||
          Number(normalize(b.ref) === q) - Number(normalize(a.ref) === q) ||
          Number(normalize(b.name).startsWith(q)) -
            Number(normalize(a.name).startsWith(q)) ||
          a.ref.localeCompare(b.ref, 'en', { numeric: true }) ||
          a.name.localeCompare(b.name, 'sv'),
      )
    if (section !== 'saved') {
      html +=
        '<div class="sub"><select aria-label="Area" id="zone"><option value="">All areas</option>' +
        [
          ...new Set(
            map.features
              .filter((f) => section === 'search' || f.cat === section)
              .flatMap((f) => [f.group, f.zone])
              .filter(Boolean),
          ),
        ]
          .map(
            (n) =>
              '<option ' +
              (zone === n ? 'selected' : '') +
              '>' +
              n +
              '</option>',
          )
          .join('') +
        '</select>'
      const kinds = [...new Set(results.map(kind))].sort()
      if (cats.includes(section) && kinds.length > 1 && section !== 'Slopes') {
        html +=
          '<select aria-label="Type" id="type"><option value="">All types</option>' +
          kinds
            .map(
              (n) =>
                '<option ' +
                (subtype === n ? 'selected' : '') +
                '>' +
                escape(n) +
                '</option>',
            )
            .join('') +
          '</select>'
      }
      results = results.filter(
        (f) => matches(f) && (!subtype || subtype === kind(f)),
      )
      html += '<small>' + results.length + ' results</small></div>'
    }
    if (section === 'OffPiste') html += offPisteNote()
    html +=
      '<div class="list">' +
      results
        .map(
          (f) =>
            '<button data-index="' +
            f.index +
            '"><span class="symbol ' +
            f.cat +
            '">' +
            svg[f.cat] +
            '</span><span>' +
            label(f) +
            '<small>' +
            grade(f) +
            escape(desc(f)) +
            '</small></span>' +
            svg.ChevronRight +
            '</button>',
        )
        .join('') +
      (results.length
        ? ''
        : '<p>' +
          (section === 'saved'
            ? 'Select a map feature and choose Save to keep it here.'
            : 'No matches. Try a different area or search term.') +
          '</p>') +
      '</div>'
  } else if (section === 'layers' || section === 'More') {
    html +=
      '<div class="list">' +
      cats
        .slice(section === 'layers' ? 0 : 3)
        .filter((k) => map.features.some((f) => f.cat === k))
        .map(row)
        .join('')
    if (section === 'layers')
      html +=
        '<hr>' +
        Object.keys(opts)
          .map(
            (k) =>
              '<div class="row"><span>' +
              svg[k] +
              name(k) +
              '</span><button role="switch" aria-label="' +
              name(k) +
              '" aria-checked="' +
              opts[k] +
              '" data-switch="' +
              k +
              '"></button></div>',
          )
          .join('')
    html += '</div>'
  } else if (section === 'detail') {
    const f = chosen
    html +=
      '<div class="detail"><h2>' +
      label(f) +
      '</h2><p>' +
      grade(f) +
      escape(
        f.cat === 'Slopes' && config.profileLanguage === 'sv'
          ? ({
              Green: 'Grön',
              Blue: 'Blå',
              Red: 'Röd',
              Black: 'Svart',
              Other: 'Övrig',
            }[f.level] || 'Pist') +
              ' · ' +
              f.zone
          : desc(f),
      ) +
      '</p>' +
      (f.cat === 'OffPiste' ? offPisteNote() + routeSource(f) : '') +
      (f.areaOnly
        ? '<p>Approximate area only. No verified route geometry is available.</p>'
        : '') +
      (f.summerOnly
        ? '<p>Listed in the summer guide. Check winter availability.</p>'
        : '') +
      (f.listing
        ? '<p><a target="_blank" rel="noopener" href="https://www.flaine.com/fiche/' +
          encodeURIComponent(f.listing) +
          '/">Flaine dining guide ↗</a></p>'
        : '') +
      (f.seats ? '<p>' + f.seats + ' people per carrier</p>' : '') +
      (f.areaOnly
        ? ''
        : f.profiles?.length
          ? profileHTML(f, config.profileLanguage)
          : '<div class="metrics"><div><small>Elevation</small>~' +
            f.elevation +
            ' m</div>' +
            (f.length
              ? '<div><small>Mapped length</small>' +
                (f.length / 1000).toFixed(2) +
                ' km</div>'
              : '') +
            '</div>') +
      (f.home
        ? '<p>Hus 4 • ungefärlig position vid 4B. Den markerade turen är en simulering, inte en vägbeskrivning.</p>'
        : f.cat === 'Slopes' &&
            config.profileLanguage === 'sv' &&
            !f.profiles?.length
          ? '<p>Markerad plats är ungefärlig. Pisten saknar en kartlagd sträckning, så ingen lutningsprofil kan visas.</p>'
          : f.approx && !f.guide
            ? '<p>Approximate location or route assignment.</p>'
            : '') +
      '<button class="primary" data-action="save">' +
      (saved.has(id(f)) ? svg.Check + 'Saved' : svg.Bookmark + 'Save') +
      '</button></div>'
  } else if (section === 'info') {
    html += config.info
  }
  panel.classList.remove('overviewing')
  panel.innerHTML = html
  if (chosen?.profiles?.length) {
    const save = panel.querySelector('[data-action="save"]')
    save.className = 'bookmarkProfile'
    const isSaved = saved.has(id(chosen))
    save.setAttribute('aria-pressed', String(isSaved))
    save.title =
      config.profileLanguage === 'en'
        ? isSaved
          ? 'Remove from saved'
          : 'Save piste'
        : isSaved
          ? 'Ta bort från sparade'
          : chosen.cat === 'OffPiste'
            ? 'Spara rutten'
            : 'Spara backen'
    save.setAttribute('aria-label', save.title)
    save.innerHTML = svg.Bookmark
    panel
      .querySelector('.heading')
      .insertBefore(save, panel.querySelector('[data-action="close"]'))
    profile = mountProfile(
      chosen,
      branch,
      (s) => {
        profileSample = s
        positionIndicator()
      },
      (i) => {
        branch = i
        update()
        map.focus(chosen, branch)
      },
    )
    positionIndicator()
  }
  if (chosen?.home) {
    const btn = document.createElement('button')
    btn.className = 'primary'
    btn.style.marginTop = '8px'
    btn.textContent = 'Starta FPV till Åre torg'
    btn.onclick = startTour
    const overview = document.createElement('button')
    overview.className = 'primary'
    overview.style.marginTop = '8px'
    overview.textContent =
      'Visa hela turen · ' +
      (map.itinerary.total / 1000).toFixed(2).replace('.', ',') +
      ' km'
    overview.onclick = () => {
      panel.classList.add('overviewing')
      map.overview()
    }
    panel.querySelector('.detail').append(btn, overview)
  }
  if ($('type'))
    $('type').onchange = (e) => {
      subtype = e.target.value
      render()
    }
  if ($('zone'))
    $('zone').onchange = (e) => {
      zone = e.target.value
      render()
    }
  update()
  if (section === 'OffPiste' && results.length) map.fitRoutes(results)
}
panel.onclick = (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const d = b.dataset
  if (d.action === 'close') open()
  if (d.cat) open(d.cat)
  if (d.index) select(map.features[d.index])
  if (d.grade) {
    toggle(levels, d.grade)
    enabled.add('Slopes')
    render()
  }
  if (d.switch) {
    if (d.switch in opts) opts[d.switch] = !opts[d.switch]
    else toggle(enabled, d.switch)
    b.setAttribute(
      'aria-checked',
      String(opts[d.switch] ?? enabled.has(d.switch)),
    )
    update()
  }
  if (d.action === 'save') {
    toggle(saved, id(chosen))
    writePreference(config.bookmarks, [...saved])
    render()
  }
}
const buttons = new Map()
function paint({ state, features, project, point, occluded, selected }) {
  $('north').firstElementChild.style.transform = 'rotate(' + state[3] + 'rad)'
  $('mode').textContent = state[4] > 1.54 ? '3D' : '2D'
  if (scenic) return
  // Keep markers clear of the controls even on a narrow portrait screen.
  const boxes = [
      ...document.querySelectorAll(
        'header > *,#filters,#areas,#panel.off-list',
      ),
    ].map((el) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return [x + width / 2, y + height / 2, width, height]
    }),
    used = new Set()
  function place(key, position, html, style, w, h, gap = 10, side = 0) {
    const screen = project(position)
    if (!screen) return
    const [px, y] = screen
    const x = px + side * (w / 2 + 18)
    if (
      x < w / 2 ||
      y < h / 2 ||
      x > innerWidth - w / 2 ||
      y > innerHeight - h / 2
    )
      return
    if (
      boxes.some(
        ([u, v, a, b]) =>
          Math.abs(u - x) < (a + w) / 2 + gap &&
          Math.abs(v - y) < (b + h) / 2 + gap,
      ) ||
      occluded(position)
    )
      return
    boxes.push([x, y, w, h])
    let node = buttons.get(key)
    if (!node) {
      node = document.createElement('button')
      node.title = key.name || key
      node.onclick = () =>
        typeof key === 'string'
          ? go(views.findIndex((v) => v[0] === key))
          : select(key)
      $('labels').append(node)
      buttons.set(key, node)
    }
    if (node.labelHTML !== html) {
      node.innerHTML = html
      node.labelHTML = html
    }
    used.add(key)
    node.className =
      style + (side === 1 ? ' right-tag' : side === -1 ? ' left-tag' : '')
    const anchor = (side - 1) * 50
    node.style.transform = `translate(${Math.round(px + side * 18)}px,${Math.round(y)}px) translate(${anchor}%,-50%)`
  }
  if (selected?.profiles?.length) {
    screenPath = selected.profiles[branch].samples.map((s) => project(s.point))
    positionIndicator()
    for (const node of buttons.values()) node.remove()
    buttons.clear()
    return
  }
  if (config.tour && !isList() && !selected?.home)
    place(
      home,
      home.anchor,
      '<span>' + svg.Lodging + ' Övre Hermelinen 4</span>',
      'pin homePin',
      165,
      40,
    )
  if (selected)
    place(
      selected,
      selected.anchor,
      '<span>' + svg[selected.cat] + escape(selected.name) + '</span>',
      'pin selected',
      155,
      40,
    )
  if (opts.labels) {
    const d = state[2],
      compact = innerWidth < 700
    const candidates = features.filter(
      (f) =>
        f.visible &&
        f !== selected &&
        (!selected?.home ||
          ['Å33', 'B37', 'B40', '104', '111'].includes(f.ref)),
    )
    for (const f of candidates.filter(
      (f) => f.cat === 'Peaks' && (config.peaks.includes(f.name) || d < 4600),
    )) {
      const p = f.anchor.clone()
      p.y += d * 0.037
      place(
        f,
        p,
        '<span>' +
          svg.Peaks +
          escape(f.name) +
          ' <em>' +
          (config.summitHeights?.[f.name] ?? f.elevation) +
          ' m</em></span>',
        'pin peak',
        160,
        36,
      )
    }
    if (!isList())
      for (const [n, x, z] of config.towns)
        place(n, point([x, z], 65), n, 'town', 96, 38)
    const priority = ['Slopes', 'Lifts', 'OffPiste']
    for (const f of candidates.sort(
      (a, b) => priority.indexOf(b.cat) - priority.indexOf(a.cat),
    )) {
      if (f.cat === 'Peaks') continue
      const p = f.anchor.clone()
      if (f.cat === 'Lifts') {
        if (
          !selected?.home &&
          !isList() &&
          d > 3700 &&
          !config.majorLifts.includes(f.ref || f.name)
        )
          continue
        if (!isList() && d > 3000 && f.name.endsWith('2')) continue
        p.y += d * 0.014
        place(
          f,
          p,
          '<span>' + svg.Lifts + escape(f.name) + '</span>',
          'pin lift',
          f.name.length * 7 + 40,
          26,
          compact ? 14 : 22,
        )
      } else if (f.cat === 'OffPiste') {
        // Avoid covering short routes with placeholder names at resort scale.
        if (d > 4500 && /^(Freeride|Ski link) [0-9]+$/.test(f.name)) continue
        // Keep the label anchor on a distinct section of each descent.
        if (f.labelAt != null) {
          const samples = f.profiles[0].samples
          p.copy(samples[Math.round((samples.length - 1) * f.labelAt)].point)
        }
        p.y += d * 0.012
        const tag = (name, side) =>
          place(
            f,
            p,
            '<span>' + svg.OffPiste + escape(name) + '</span>',
            'pin OffPiste',
            compact ? name.length * 6 + 30 : name.length * 7 + 40,
            compact ? 23 : 28,
            compact ? 6 : 12,
            side,
          )
        tag(compact && f.shortName ? f.shortName : f.name, f.labelSide ?? 0)
        if (f.shortName && f.labelSide && !used.has(f)) {
          if (!compact) tag(f.shortName, f.labelSide)
          if (!used.has(f)) tag(f.shortName, -f.labelSide)
        }
      } else if (f.cat === 'Slopes') {
        if (config.namedRuns && (d < 2600 || isList())) {
          place(
            f,
            p,
            '<span>' + grade(f) + escape(f.name) + '</span>',
            'pin peak piste',
            f.name.length * 7 + 43,
            26,
            compact ? 14 : 24,
          )
        } else if (f.ref && (d < 6800 || isList()))
          place(
            f,
            p,
            '<span style="background:' +
              colors[f.level] +
              '">' +
              escape(f.ref) +
              '</span>',
            'number',
            23,
            23,
            d > 3900 ? 36 : 20,
          )
      } else {
        p.y += d * 0.014
        place(f, p, svg[f.cat], 'marker ' + f.cat, 31, 31, d > 3500 ? 30 : 14)
      }
    }
  }
  for (const [key, node] of buttons)
    if (!used.has(key)) {
      node.remove()
      buttons.delete(key)
    }
}
function go(i, instant = false) {
  if (i < 0) return
  area = i
  open()
  map.preset(i, instant)
  picker.remember(config, i)
  for (const b of $('areas').children)
    b.classList.toggle('current', +b.dataset.area === i)
  $('areas')
    .querySelector('.current')
    ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
export async function start(menu, initialView, icons, region, tour) {
  picker = menu
  svg = icons
  home = tour?.home
  config = region
  views = config.views
  $('credits').textContent = config.credits
  $('loading').querySelector('span').textContent =
    'Building ' + config.name + ' in 3D…'
  $('map').setAttribute(
    'aria-label',
    'Interactive terrain of ' +
      config.name +
      '. Drag to pan, right drag to rotate, scroll to zoom. Swipe vertically with two fingers to tilt, pinch to zoom or twist to rotate.',
  )
  const bookmarks = readPreference(config.bookmarks)
  saved = new Set(Array.isArray(bookmarks) ? bookmarks : [])
  map = await makeMap($('map'), paint, select, config, initialView, tour)
  // Older saves used the display name and first vertex. Migrate by name
  // on this map only, including previously used spellings and split routes.
  for (const entry of [...saved]) {
    if (typeof entry !== 'string' || !entry.includes('|')) continue
    const [cat, , title] = entry.split('|')
    const match = map.features.find(
      (f) =>
        f.uid &&
        f.cat === cat &&
        [f.name, ...(f.aliases ?? [])].some(
          (n) => normalize(n) === normalize(title),
        ),
    )
    if (match) {
      saved.delete(entry)
      saved.add(match.uid)
    }
  }
  if (tour)
    startTour = tour.installTour(
      map,
      () => open(),
      () => select(home),
    )
  $('filters').innerHTML = ['Slopes', 'Lifts', 'Dining', 'More']
    .map(
      (k) =>
        '<button class="surface" data-cat="' +
        k +
        '">' +
        svg[k] +
        name(k) +
        (k === 'More' ? '' : svg.ChevronDown) +
        '</button>',
    )
    .join('')
  $('filters').onclick = (e) => {
    const b = e.target.closest('button')
    if (b) open(b.dataset.cat)
  }
  function cards() {
    $('areas').innerHTML = (scenic ? config.scenic : config.areas)
      .map(
        (i) =>
          '<button data-area="' +
          i +
          '" style="background-image:linear-gradient(transparent 25%,#071933d9),url(' +
          asset(config.root + 'view' + i + '.jpg') +
          ')">' +
          views[i][0] +
          '</button>',
      )
      .join('')
  }
  cards()
  function switchCamera() {
    if (!scenic) previousArea = area
    scenic = !scenic
    document.body.classList.toggle('scenic', scenic)
    $('camera').setAttribute('aria-pressed', String(scenic))
    $('camera').title = scenic ? 'Back to map (Esc)' : 'Scenic views'
    $('camera').innerHTML = scenic ? svg.X : svg.Camera
    cards()
    go(scenic ? config.scenic[0] : previousArea)
  }
  $('brand').onclick = async () => {
    const choice = await picker.choose()
    if (!choice) return
    if (choice.region !== config.id) picker.navigate(choice.id)
    else if (choice.presets[0] !== area) go(choice.presets[0])
  }
  $('camera').onclick = switchCamera
  $('areas').onclick = (e) => {
    if (e.target.dataset.area) go(+e.target.dataset.area)
  }
  query.onfocus = () => open('search')
  query.oninput = () => {
    if (section !== 'search') open('search')
    else render()
  }
  query.onkeydown = (e) => {
    if (e.key === 'Enter' && results.length) {
      select(results[0])
      query.blur()
    }
  }
  $('clear').onclick = () => {
    query.value = ''
    query.focus()
    open('search')
  }
  for (const k of ['layers', 'saved', 'info']) $(k).onclick = () => open(k)
  $('credits').onclick = () => open('info')
  $('plus').onclick = () => map.zoom(0.74)
  $('minus').onclick = () => map.zoom(1.35)
  $('mode').onclick = map.toggle
  $('north').onclick = map.north
  $('reset').onclick = () => go(area)
  $('full').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
  document.onkeydown = (e) => {
    if (picker.dialog.open) return
    if (scenic) {
      if (e.key === 'Escape') switchCamera()
      return
    }
    if (e.key === 'Escape') {
      query.blur()
      open()
    }
    if (e.key === '/' && document.activeElement !== query) {
      e.preventDefault()
      query.focus()
    }
  }
  go(initialView, true)
  $('loading').remove()
}
