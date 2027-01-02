import { thresholds, colors } from './gradient'
import './profile.css'
const fmt = (n) => n.toFixed(1).replace('.', ',')
const angle = (n) => fmt(n) + '°'
const distance = (n) =>
  n >= 1000
    ? (n / 1000).toFixed(2).replace('.', ',') + ' km'
    : Math.round(n) + ' m'
export function profileHTML(f, lang = 'sv') {
  const en = lang === 'en'
  if (!f.profiles.length)
    return en
      ? '<p>No mapped line is available for this piste.</p>'
      : '<p>Den här pisten saknar en kartlagd sträckning. Ingen lutningsprofil finns.</p>'
  const options = f.profiles
    .map(
      (part, i) =>
        '<option value="' +
        i +
        (en ? '">Part ' : '">Del ') +
        (i + 1) +
        ' · ' +
        distance(part.length) +
        '</option>',
    )
    .join('')
  const legend = thresholds
    .map(
      (t, i) => '<span style="left:' + (t / 32) * 100 + '%">' + t + '°</span>',
    )
    .join('')
  const keys = Object.values(colors)
  const stops = thresholds.flatMap((t, i) => [
    keys[i] + ' ' + ((t - 2) / 32) * 100 + '%',
    keys[i + 1] + ' ' + ((t + 2) / 32) * 100 + '%',
  ])
  return `<section class="profile" lang="${lang}">
  <div class="profile-head"><strong>${en ? 'Slope profile' : 'Lutningsprofil'}</strong>${f.profiles.length > 1 ? `<select id="branch" aria-label="${en ? 'Section' : 'Delsträcka'}">${options}</select>` : ''}</div>
  <div class="profile-stats"><div><small>${en ? 'Drop' : 'Fallhöjd'}</small><b id="drop"></b></div><div><small>${en ? 'Average' : 'Snitt'}</small><b id="average"></b></div><button id="steep" title="${en ? 'Show steepest point' : 'Visa brantaste punkten'}"><small>${en ? 'Steepest' : 'Brantast'} ↗</small><b></b></button></div>
  <div class="profile-row"><button id="gradeMode">${en ? 'Slope' : 'Lutning'}</button><button id="heightMode">${en ? 'Elevation' : 'Höjd'}</button><output id="reading"></output></div>
  <div id="plot" role="slider" tabindex="0" aria-label="${en ? 'Position on piste' : 'Punkt längs backen'}" aria-valuemin="0"><svg viewBox="0 0 300 130"></svg></div>
  <div class="legendScale" style="background:linear-gradient(to right,${stops.join(',')})"><span>0°</span>${legend}<span>32°+</span></div>
  <small class="profile-note"></small>
 </section>`
}

export function mountProfile(f, partIndex, onPoint, onPart) {
  let part,
    idx,
    mode = 'angle',
    x,
    y
  const $ = (id) => document.getElementById(id)
  const plot = $('plot'),
    svg = plot.querySelector('svg')
  const en = plot.closest('.profile').lang === 'en'
  const marker = document.createElement('div')
  marker.id = 'profile-marker'
  document.body.append(marker)
  function pick(i) {
    idx = Math.max(0, Math.min(part.samples.length - 1, i))
    const s = part.samples[idx],
      color = '#' + s.color.getHexString()
    const reading =
      distance(s.d) +
      ' · ' +
      Math.round(s.elevation) +
      (en ? ' m asl' : ' m ö.h.')
    const value = angle(s.angle) + ' / ' + fmt(s.grade * 100) + ' %'
    $('reading').textContent = value
    plot.setAttribute('aria-valuenow', idx)
    plot.setAttribute('aria-valuetext', reading + ', ' + value)
    $('cursor').setAttribute('transform', 'translate(' + x(s) + ' 0)')
    $('cursorDot').setAttribute('cy', y(s))
    $('cursorDot').setAttribute('fill', color)
    $('plotReadout').textContent = reading
    marker.style.setProperty('--tone', color)
    marker.textContent = angle(s.angle)
    onPoint(s)
  }
  function draw() {
    const data = part.samples,
      values = data.map((s) => s[mode])
    const isAngle = mode === 'angle',
      step = isAngle ? 5 : 10
    const low =
      Math.floor(Math.min(...values, isAngle ? 0 : Infinity) / step) * step
    const high = Math.max(
      low + step,
      Math.ceil(Math.max(...values) / step) * step,
    )
    x = (s) => 34 + (s.d / part.length) * 260
    y = (s) => 97 - (85 * (s[mode] - low)) / (high - low)
    const path = data.map((s) => x(s) + ',' + y(s)).join(' ')
    const stops = data
      .map(
        (s) =>
          '<stop offset="' +
          s.d / part.length +
          '" stop-color="#' +
          s.color.getHexString() +
          '"/>',
      )
      .join('')
    const grid = [0, 0.5, 1]
      .map(
        (t) =>
          '<path d="M34 ' +
          (12 + 85 * t) +
          'h260" stroke="#dbe4ed" stroke-dasharray="3 3"/><text x="29" y="' +
          (16 + 85 * t) +
          '" text-anchor="end">' +
          (high - (high - low) * t).toLocaleString('sv-SE') +
          (isAngle ? '°' : '') +
          '</text>',
      )
      .join('')
    svg.innerHTML = `<defs><linearGradient id="trackGradient" gradientUnits="userSpaceOnUse" x1="34" x2="294">${stops}</linearGradient></defs>
  ${grid}<polygon points="34,97 ${path} 294,97" fill="url(#trackGradient)" opacity=".15"/>
  <polyline points="${path}" fill="none" stroke="url(#trackGradient)" stroke-width="3" stroke-linejoin="round"/>
  <g id="cursor"><path d="M0 5V100" stroke="#142237" stroke-dasharray="3 2"/><circle id="cursorDot" r="5" stroke="white" stroke-width="2"/></g>
  <text x="34" y="119">0 m</text><text x="294" y="119" text-anchor="end">${distance(part.length)}</text><text x="162" y="119" text-anchor="middle" id="plotReadout"></text>`
    $('gradeMode').setAttribute('aria-pressed', isAngle)
    $('heightMode').setAttribute('aria-pressed', !isAngle)
    pick(idx)
  }
  function choose(index, pointIndex) {
    part = f.profiles[index]
    idx = pointIndex ?? part.steepest
    if ($('branch')) $('branch').value = index
    $('drop').textContent = Math.round(part.drop) + ' m'
    $('average').textContent = angle(
      (Math.atan(part.drop / part.length) * 180) / Math.PI,
    )
    $('steep').querySelector('b').textContent = angle(
      part.samples[part.steepest].angle,
    )
    plot.setAttribute('aria-valuemax', part.samples.length - 1)
    const baseline = Math.min(60, Math.round(part.length))
    plot.closest('.profile').querySelector('.profile-note').textContent = en
      ? f.cat === 'OffPiste'
        ? `Slope estimated over ${baseline} m along a rough line. Short drops may be missed. Colors do not indicate avalanche risk.`
        : `Local slope estimated over ${baseline} m. Colors show steepness independently of the piste grade.`
      : f.cat === 'OffPiste'
        ? `Färgerna visar uppskattad lutning längs rutten över ca ${baseline} m. De anger inte lavinfara.`
        : 'Uppskattad lutning längs pisten över ca ' +
          baseline +
          ' m. Färgerna visar lokal lutning, inte pistens klassning.'
    draw()
  }
  function pointer(e) {
    const bounds = svg.getBoundingClientRect()
    pick(
      Math.round(
        ((((e.clientX - bounds.left) / bounds.width) * 300 - 34) / 260) *
          (part.samples.length - 1),
      ),
    )
  }
  plot.onpointerdown = (e) => {
    plot.setPointerCapture(e.pointerId)
    pointer(e)
  }
  plot.onpointermove = pointer
  plot.onkeydown = (e) => {
    const keys = {
      ArrowLeft: idx - 1,
      ArrowRight: idx + 1,
      Home: 0,
      End: part.samples.length - 1,
    }
    if (Object.hasOwn(keys, e.key)) {
      e.preventDefault()
      pick(keys[e.key])
    }
  }
  $('gradeMode').onclick = () => {
    mode = 'angle'
    draw()
  }
  $('heightMode').onclick = () => {
    mode = 'elevation'
    draw()
  }
  $('steep').onclick = () => pick(part.steepest)
  if ($('branch'))
    $('branch').onchange = (e) => {
      const i = Number(e.target.value)
      choose(i)
      onPart(i)
    }
  choose(partIndex)
  return { marker, choose, pick }
}
