import { instructions, surrounding } from './maps.js'
export const flaine = {
  id: 'flaine',
  name: 'Flaine',
  country: 'France',
  version: 2,
  root: '/flaine/',
  features: 'features.json',
  offPiste: 'offpiste.json',
  buildings: 'buildings.json',
  detail: 'bowl.jpg',
  skyline: 'skyline.jpg',
  origin: [986000, 6550500],
  crs: 'EPSG:2154',
  datum: 1600,
  relief: 1,
  fine: { left: -3072, top: -6144, width: 4609, rows: 4609, step: 2, scale: 8 },
  bounds: [6200, 6400],
  maxDistance: 14500,
  horizonStride: 1,
  visibility: 32400,
  tour: false,
  profileLanguage: 'en',
  namedRuns: true,
  treeStride: 3,
  bookmarks: 'flaine.saved',
  views: [
    ['Flaine', 520, -480, 5330, -2.46, 0.39],
    ['Forum', -222, -1350, 835, 0.37, 0.48],
    ['Grandes Platières', 1900, 835, 1470, -2.3, 0.29],
    ['Aup de Véran', -320, 385, 2450, 2.95, 0.49],
    ['Grands Vans', 640, -2010, 2290, -0.52, 0.47],
    ['Overview', 1370, -1680, 11100, -2.89, 1.22],
    ['Flaine Forum', -218, -1355, 197, 0.25, 0.24],
    ['Désert Blanc', 1650, 180, 1180, -2.74, 0.19],
    ['Les Platières', 2030, 933, 375, -2.34, 0.16],
    ['La Forêt', -155, -1590, 370, 0.3, 0.2],
    ['Le Colonney', -315, 2533, 1540, 2.9, 0.13],
    ['Grands Vans', 950, -2720, 1040, -0.82, 0.18],
    ['Vernant', 62, -3450, 1940, -0.18, 0.64],
    ['Gers', 2660, -1800, 2690, -2.86, 0.51],
    ['Cascades', 3630, -2940, 7240, 2.48, 0.82],
    ['DMC', 984.9, -100.3, 104, -2.21, 0.24],
    ['Lac de Gers', 2430, -3920, 1400, -2.56, 0.26],
  ],
  areas: [5, 0, 1, 2, 3, 4, 12, 13, 14],
  scenic: [6, 7, 8, 9, 10, 11, 15, 16],
  towns: [['Flaine', -194, -1360]],
  peaks: ['Les Grandes Platières', 'Tête du Colonney', 'Tête de Véret'],
  majorLifts: [
    'Grandes Platières',
    'Aup de Véran',
    'Grands Vans',
    'Désert Blanc',
    'Lindars Nord',
    'Aujon',
    'Gers',
    'Vernant',
  ],
  zone(f) {
    const { x, z } = f.anchor
    if (x > 3600 && z < -4000) return 'Cascades'
    if (x > 2100 && z < -1100) return 'Gers'
    if (z < -2800) return 'Vernant'
    return z < -1740
      ? 'Grands Vans'
      : z < -950 && x < 640
        ? 'Forum'
        : x > 760
          ? 'Grandes Platières'
          : z > 0
            ? 'Aup de Véran'
            : 'Flaine'
  },
  credits: '© IGN France · OpenStreetMap · Copernicus',
  info:
    instructions +
    `Flaine · January 2027. Natural vertical scale. Includes the <a href="https://www.grand-massif.com/infos-ouverture-pistes/" target="_blank" rel="noopener">five Flaine sectors</a> and Les Cascades to Sixt. Fun zones without verified tracks and touring and Nordic routes have area pins only. Check the <a href="https://www.flaine.com/commerces-services/bars-restaurants/" target="_blank" rel="noopener">Flaine directory</a> for dining details. The optional off-piste layer uses approximate descent excerpts from <a href="https://www.camptocamp.org/" target="_blank" rel="noopener">Camptocamp.org contributors</a>, adapted on 2 January 2027 under <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>. Each card links to its route and contributors. The map is for exploration only. No live operating data. See the <a href="https://www.flaine.com/en/piste-map/" target="_blank" rel="noopener">official piste map</a>.</p><p>Ground, canopy and buildings adapted from © IGN France, LiDAR HD and BD TOPO, downloaded 1 January 2027 under <a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence/" target="_blank">Licence Ouverte 2.0</a>. Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a> (ODbL). ` +
    surrounding,
}
