// All view coordinates are metres east and south of the local origin.
const instructions = `<div class="list about"><p>Drag to pan, scroll or pinch to zoom. Swipe up with two fingers to see the horizon or down for a more overhead view. Twist to rotate. With a mouse, right-drag or Shift-drag to rotate and tilt. Tap a line or marker for details.</p><p>Use the camera button for scenic views. Press Escape or × to return. Snow, trees, facades, roof shapes and lift structures are modeled. `
const surrounding = `Surrounding elevation adapted from <a href="https://registry.opendata.aws/copernicus-dem/" target="_blank">Copernicus DEM GLO-30</a>. Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.</p></div>`
export const are = {
  id: 'are',
  name: 'Åre',
  country: 'Sweden',
  version: 1,
  root: '/',
  features: 'are.json',
  origin: [13.035, 63.411],
  crs: 'local',
  datum: 370,
  relief: 1.36,
  fine: { left: -7168, top: -4096, width: 7681, rows: 4097, step: 2, scale: 8 },
  bounds: [9600, 6500],
  maxDistance: 15500,
  horizonStride: 2,
  visibility: 15700,
  tour: true,
  profileLanguage: 'sv',
  treeStride: 2,
  bookmarks: 'saved',
  views: [
    ['Åre by', 2320, 75, 5650, -0.17, 0.29],
    ['Högzon', 2210, -1840, 3040, 0.54, 0.43],
    ['Björnen', 5400, 1800, 4100, 0.34, 0.49],
    ['Duved', -5070, 460, 4250, -0.34, 0.42],
    ['Tegefjäll', -3180, 715, 3140, 0.34, 0.44],
    ['Overview', -80, 310, 11400, 0, 0.81],
    ['Åreskutan', 2680, -2020, 1580, 1.08, 0.31],
    ['Åre torg', 2210, 1195, 245, -0.25, 0.33],
    ['VM 8:an', 1298, 277, 56, 2.74, 0.44],
    ['Gondolen', 1754, -1169, 65, 2.45, 0.29],
    ['Kabinbanan', 2139, -278, 178, 1.86, 0.31],
    ['Björnen', 6230, 2733, 134, -0.47, 0.34],
  ],
  areas: [5, 0, 1, 2, 3, 4],
  scenic: [6, 7, 8, 9, 10, 11],
  towns: [
    ['Åre by', 2300, 1110],
    ['Duved', -5720, 1850],
    ['Björnen', 5890, 2680],
    ['Tegefjäll', -3010, 1630],
  ],
  peaks: ['Åreskutan', 'Mullfjället'],
  summitHeights: { Åreskutan: '1,420' },
  majorLifts: [
    'Å29',
    'Å22',
    'Å34',
    'H23',
    'B37',
    'B40',
    'D3',
    'D9',
    'Å19',
    'Å14',
    'Å31',
    'H24',
    'B36',
  ],
  zone(f) {
    if (f.cat === 'Lifts') {
      const zone = { H: 'Högzon', Å: 'Åre by', B: 'Björnen' }[f.ref[0]]
      if (zone) return zone
    }
    const { x, z } = f.anchor
    return x < -4200
      ? 'Duved'
      : x < -1750
        ? 'Tegefjäll'
        : x > 3800
          ? 'Björnen'
          : z < -950
            ? 'Högzon'
            : 'Åre by'
  },
  credits: '© OpenStreetMap · Copernicus · ArcticDEM · ESA',
  info:
    instructions +
    `Heights are exaggerated 1.36×. Routes and place listings may be incomplete or approximate. No live opening status. Check <a href="https://www.skistar.com/en/ski-destinations/are/winter-in-are/weather-and-slopes/" target="_blank" rel="noopener">SkiStar</a> for current conditions.</p><p>Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a> (ODbL). Detailed relief adapted from <a href="https://doi.org/10.7910/DVN/3VDC4W" target="_blank">ArcticDEM</a> v4.1 (Porter et al., Polar Geospatial Center). Forest cover adapted from <a href="https://doi.org/10.5281/zenodo.7254221" target="_blank">ESA WorldCover</a> 2021 v200. Both <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank">CC BY 4.0</a>. Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. ` +
    surrounding,
}
export const flaine = {
  id: 'flaine',
  name: 'Flaine',
  country: 'France',
  version: 2,
  root: '/flaine/',
  features: 'features.json',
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
    `Flaine · January 2027. Natural vertical scale. Includes the <a href="https://www.grand-massif.com/infos-ouverture-pistes/" target="_blank" rel="noopener">five Flaine sectors</a> and Les Cascades to Sixt. Fun zones without verified tracks and touring and Nordic routes have area pins only. Check the <a href="https://www.flaine.com/commerces-services/bars-restaurants/" target="_blank" rel="noopener">Flaine directory</a> for dining details. The map is for exploration only. No live operating data. See the <a href="https://www.flaine.com/en/piste-map/" target="_blank" rel="noopener">official piste map</a>.</p><p>Ground, canopy and buildings adapted from © IGN France, LiDAR HD and BD TOPO, downloaded 1 January 2027 under <a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence/" target="_blank">Licence Ouverte 2.0</a>. Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a> (ODbL). ` +
    surrounding,
}
