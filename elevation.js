import { MathUtils } from 'three'

export async function elevations(bytes, { width, rows }) {
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'))
  const grid = new Uint16Array(await new Response(stream).arrayBuffer())
  if (grid.length !== width * rows) throw Error('Invalid resort elevation grid')
  for (let row = 0; row < grid.length; row += width) {
    for (let i = row + 1; i < row + width; i++) grid[i] += grid[i - 1]
  }
  return grid
}

export function heightField(parent, fine, { relief, datum, fine: grid }) {
  const { left, top, width, rows, step, scale } = grid
  const right = left + (width - 1) * step,
    bottom = top + (rows - 1) * step
  return (x, z) => {
    const local = x >= left && x < right && z >= top && z < bottom
    const data = local ? fine : parent
    const stride = local ? width : 1793
    const u = local
      ? (x - left) / step
      : MathUtils.clamp(x / 16 + 896, 0, 1791.999)
    const v = local
      ? (z - top) / step
      : MathUtils.clamp(z / 16 + 640, 0, 1279.999)
    const i = Math.floor(u) + Math.floor(v) * stride
    const s = u - Math.floor(u),
      t = v - Math.floor(v)
    const a = data[i] * (1 - s) + data[i + 1] * s
    const b = data[i + stride] * (1 - s) + data[i + stride + 1] * s
    return ((a * (1 - t) + b * t) / (local ? scale : 4) - datum) * relief
  }
}
