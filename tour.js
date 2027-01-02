import * as T from 'three'
import {
  createElement,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  X,
  RotateCcw,
  House,
  Video,
  ChevronDown,
  ChevronUp,
} from 'lucide'
import { clamp, smooth } from './tour-route'
import { landscape } from './tour-land'
import { details } from './tour-props'
import { makeRig } from './tour-rig'
import './tour.css'
const icon = (i) => createElement(i).outerHTML
const $ = (id) => document.getElementById(id)
const labels = {
  ski: 'Skidåkning',
  tow: 'Släplift',
  chair: 'Stollift',
  rail: 'Bergbana',
  walk: 'Anslutning',
}
function setup(source, route) {
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(83, 1, 0.09, 50000)
  const land = landscape(world, route, source)
  const props = details(world, route, land, source)
  const rig = makeRig()
  function render(renderer, d) {
    // The train stops inside the station, short of the end of the tracks.
    const remaining = route.total - d
    if (remaining < 15) d -= 7 * (1 - remaining / 15) ** 2
    const { p, section: s } = route.at(d)
    const ski = s.type === 'ski',
      chair = s.type === 'chair'
    const margin = Math.min(d - s.start, s.end - d)
    const phase = d * 0.153
    const carve = ski
      ? smooth(margin / 19) * (s.i === 0 ? 0.12 : s.i === 1 ? 0.65 : 1.55)
      : 0
    const sway = carve * Math.sin(phase),
      turn = carve * Math.sin(phase + 0.54)
    const r = route.right(d)
    p.addScaledVector(r, sway)
    const eye = s.type === 'rail' ? 2.65 : 1.64
    const ground = land.field(p.x, p.z)
    p.y = chair
      ? Math.max(props.chairHeight(d), p.y + 1.6)
      : Math.max(ground + eye - 0.15, p.y + eye)
    p.y += ski
      ? 0.029 * Math.sin(phase * 6) + 0.012 * Math.sin(d * 3)
      : 0.012 * Math.sin(phase)
    const look = chair ? 17 : s.type === 'rail' ? 9 : 7
    const dir = route.dir(d + 2.6, Math.min(look, Math.max(3, margin + 2)))
    const slope = Math.atan2(dir.y, Math.hypot(dir.x, dir.z))
    dir.y = 0
    dir.normalize()
    const yaw =
      carve * 0.124 * Math.cos(phase + 0.31) +
      (chair ? 0.19 * Math.sin(phase * 0.16) : 0)
    dir.applyAxisAngle(new T.Vector3(0, 1, 0), -yaw)
    const pitch = chair
      ? -0.105
      : (clamp(slope, -0.42, 0.34) -
          (ski ? 0.16 : s.type === 'rail' ? 0.08 : 0.095)) *
        smooth(remaining / 24)
    camera.aspect = innerWidth / innerHeight
    camera.fov = camera.aspect < 1 ? 94 : 83
    camera.updateProjectionMatrix()
    camera.position.copy(p)
    camera.lookAt(p.x + dir.x, p.y + Math.tan(pitch), p.z + dir.z)
    camera.rotateZ(turn * 0.067 + 0.006 * Math.sin(phase * 2))
    land.move(p, dir)
    props.move(p, d)
    renderer.render(world, camera)
    rig(renderer, camera.aspect, s.type, phase, turn)
    return Math.round(ground + 370)
  }
  return render
}
export function installTour(map, clearMap, showHome) {
  const { source } = map
  const route = map.itinerary
  const { sections, total } = route
  const controls = document.createElement('div')
  controls.id = 'tour'
  controls.lang = 'sv'
  controls.hidden = true
  const stages = sections
    .map(
      (s) =>
        '<option value="' +
        s.i +
        '">' +
        (s.i + 1) +
        '. ' +
        s.title +
        '</option>',
    )
    .join('')
  const line = sections
    .flatMap((s) => s.line.map((p) => [p.x - 2000, p.z - 400].join(',')))
    .join(' ')
  controls.innerHTML = `
 <div id="tourTop"><div class="tourGlass" id="tourTitle"><small id="tourKind"></small><select id="stage" aria-label="Välj etapp">${stages}</select><div id="tourStats"></div></div>
 <button class="tourGlass" id="endRide" title="Till kartan">${icon(X)}<span>Avsluta</span></button></div>
 <div id="tourTrack" class="tourGlass"><small>HEM → ÅRE TORG</small><svg viewBox="0 0 4500 2700"><polyline points="${line}" stroke="#a1b9d1" stroke-width="58" fill="none" stroke-linejoin="round"/><polyline id="progressLine" points="${line}" stroke="#65deff" stroke-width="64" fill="none" stroke-linejoin="round" pathLength="1"/><circle cx="198" cy="752" r="95" fill="#fff"/><circle id="tourDot" r="140" stroke="white" stroke-width="44" fill="#ff622e"/></svg></div>
 <div id="transport" class="tourGlass">
 <div class="rideRow"><button title="Föregående etapp" id="previous">${icon(SkipBack)}</button><button id="playRide" title="Pausa"></button><button id="next" title="Nästa etapp">${icon(SkipForward)}</button>
 <input id="seek" aria-label="Position längs rutten" type="range" min="0" max="${total}" step="any" value="0">
 <span id="km"></span><button id="foldRide" title="Visa eller dölj hastigheter">${icon(ChevronDown)}</button></div>
 <div id="speeds">${[
   ['skiRate', 'Skidåkning', 1],
   ['liftRate', 'Liftar', 4],
 ]
   .map(
     ([key, title, initial]) =>
       `<label>${title}<select id="${key}">${[0.5, 1, 1.5, 2, 4, 8, 16, 32].map((n) => '<option ' + (n === initial ? 'selected' : '') + ' value="' + n + '">' + String(n).replace('.', ',') + '×</option>').join('')}</select></label>`,
   )
   .join('')}</div>
 </div>
 <div id="tourNotice">Simulerad tur · uppskattad anslutning</div>
 <div id="tourLoading">Förbereder turen…</div>`
  document.body.append(controls)
  const launch = document.createElement('div')
  launch.id = 'tourLaunch'
  launch.innerHTML = `<button id="findHome" title="Visa Övre Hermelinen 4">${icon(House)}<span>Hem</span></button><button id="startRide">${icon(Video)} FPV · Hem till Åre</button>`
  document.body.append(launch)
  let render,
    playing = false,
    position = 0,
    last = 0,
    dirty = false,
    active = false
  function play(state) {
    playing = state
    last = 0
    $('playRide').innerHTML = icon(
      playing ? Pause : position >= total ? RotateCcw : Play,
    )
    $('playRide').title = playing
      ? 'Pausa'
      : position >= total
        ? 'Spela igen'
        : 'Spela'
  }
  function seek(d) {
    // Range inputs can round the maximum a fraction of a millimetre down.
    position = d >= total - 0.001 ? total : clamp(d, 0, total)
    $('seek').value = position
    last = 0
    dirty = true
    if (position === total || !playing) play(false)
  }
  function frame(renderer, now) {
    if (!active || !render) return
    if (!playing && !dirty) return
    if (playing && last) {
      const { section: s } = route.at(position)
      const rate = Number($(s.lift ? 'liftRate' : 'skiRate').value)
      const approach =
        s.type === 'ski' ? 0.4 + 0.6 * smooth((s.end - position) / 24) : 1
      position = Math.min(
        s.end,
        position +
          Math.min(0.25, (now - last) / 1000) * s.speed * approach * rate,
      )
      if (position >= total) play(false)
    }
    last = now
    dirty = false
    const altitude = render(renderer, position)
    const { section: s, p } = route.at(position)
    $('tourKind').textContent =
      position >= total
        ? 'Framme · Åre torg'
        : labels[s.type] + ' · ' + (s.i + 1) + ' / ' + sections.length
    $('stage').value = s.i
    $('tourStats').textContent =
      altitude +
      ' m ö.h.   ·   ' +
      ((total - position) / 1000).toFixed(2).replace('.', ',') +
      ' km kvar'
    $('seek').value = position
    $('km').textContent = (position / 1000).toFixed(1).replace('.', ',') + ' km'
    $('progressLine').setAttribute('stroke-dasharray', position / total + ' 1')
    $('tourDot').setAttribute('cx', p.x - 2000)
    $('tourDot').setAttribute('cy', p.z - 400)
    $('tourLoading').hidden = true
  }
  function start() {
    if (active) return
    clearMap()
    active = true
    controls.hidden = false
    document.body.classList.add('riding')
    $('tourLoading').hidden = false
    seek(0)
    play(true)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!active) return
        try {
          render ??= setup(source, route)
          map.ride(frame)
        } catch (error) {
          console.error(error)
          $('tourLoading').textContent =
            'Kunde inte starta turen. Återgå till kartan.'
        }
      }),
    )
  }
  function exit() {
    active = false
    play(false)
    controls.hidden = true
    document.body.classList.remove('riding')
    map.ride(null)
  }
  $('startRide').onclick = start
  $('findHome').onclick = showHome
  $('endRide').onclick = exit
  $('playRide').onclick = () => {
    if (position >= total) seek(0)
    play(!playing)
  }
  $('seek').oninput = (e) => seek(Number(e.target.value))
  $('stage').onchange = (e) => seek(sections[e.target.value].start)
  $('previous').onclick = () => {
    const s = route.at(position).section
    seek(
      position > s.start + 5 ? s.start : sections[Math.max(0, s.i - 1)].start,
    )
  }
  $('next').onclick = () => seek(route.at(position).section.end)
  $('foldRide').onclick = () => {
    $('speeds').hidden = !$('speeds').hidden
    $('foldRide').innerHTML = icon($('speeds').hidden ? ChevronUp : ChevronDown)
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (!active) return
      e.stopPropagation()
      if (e.key === 'Escape') exit()
      if (e.code === 'Space' && e.target.tagName !== 'SELECT') {
        e.preventDefault()
        $('playRide').click()
      }
    },
    true,
  )
  window.addEventListener('resize', () => {
    dirty = true
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active) play(false)
  })
  return start
}
