import { instructions, surrounding } from './maps.js'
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
