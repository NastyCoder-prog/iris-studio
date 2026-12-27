import { hexToRgb, relativeLuminance, rgbToHex, type RGB } from './color'

export type PaletteColor = {
  hex: string
  rgb: RGB
  population: number
}

export type PixelSource = {
  data: ArrayLike<number>
}

type Channel = 'r' | 'g' | 'b'

const CHANNELS: Channel[] = ['r', 'g', 'b']

type Box = {
  pixels: RGB[]
  longest: Channel
  range: number
}

function samplePixels(source: PixelSource, step: number): RGB[] {
  const { data } = source
  const pixelCount = Math.floor(data.length / 4)
  const pixels: RGB[] = []
  for (let index = 0; index < pixelCount; index += step) {
    const offset = index * 4
    if (data[offset + 3] < 128) continue
    pixels.push({ r: data[offset], g: data[offset + 1], b: data[offset + 2] })
  }
  return pixels
}

function makeBox(pixels: RGB[]): Box {
  let longest: Channel = 'r'
  let range = -1

  for (const channel of CHANNELS) {
    let min = 255
    let max = 0
    for (const pixel of pixels) {
      const value = pixel[channel]
      if (value < min) min = value
      if (value > max) max = value
    }
    if (max - min > range) {
      range = max - min
      longest = channel
    }
  }

  return { pixels, longest, range }
}

function averageColor(pixels: RGB[]): RGB {
  let r = 0
  let g = 0
  let b = 0
  for (const pixel of pixels) {
    r += pixel.r
    g += pixel.g
    b += pixel.b
  }
  const count = Math.max(1, pixels.length)
  return {
    r: Math.round(r / count),
    g: Math.round(g / count),
    b: Math.round(b / count),
  }
}

function splitBox(box: Box): [Box, Box] {
  const channel = box.longest
  const sorted = [...box.pixels].sort((a, b) => a[channel] - b[channel])
  const middle = Math.floor(sorted.length / 2)
  return [makeBox(sorted.slice(0, middle)), makeBox(sorted.slice(middle))]
}

function colorDistance(a: RGB, b: RGB): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b)
}

export function extractPalette(
  source: PixelSource,
  count = 6,
  options: { step?: number; maxSamples?: number } = {},
): PaletteColor[] {
  const requested = Math.max(1, Math.min(12, Math.floor(count)))
  const pixelCount = Math.floor(source.data.length / 4)
  const maxSamples = Math.max(1, options.maxSamples ?? 40000)
  const step = Math.max(
    1,
    Math.floor(options.step ?? Math.max(1, Math.round(pixelCount / maxSamples))),
  )

  const pixels = samplePixels(source, step)
  if (pixels.length === 0) return []

  let boxes: Box[] = [makeBox(pixels)]

  while (boxes.length < requested) {
    let targetIndex = -1
    let bestRange = 0
    let bestCount = 0

    for (let index = 0; index < boxes.length; index++) {
      const box = boxes[index]
      if (box.pixels.length < 2 || box.range === 0) continue
      if (
        box.range > bestRange ||
        (box.range === bestRange && box.pixels.length > bestCount)
      ) {
        bestRange = box.range
        bestCount = box.pixels.length
        targetIndex = index
      }
    }

    if (targetIndex === -1) break
    const [left, right] = splitBox(boxes[targetIndex])
    boxes = [...boxes.slice(0, targetIndex), left, right, ...boxes.slice(targetIndex + 1)]
  }

  const total = pixels.length
  let colors: PaletteColor[] = boxes.map((box) => {
    const rgb = averageColor(box.pixels)
    return {
      rgb,
      hex: rgbToHex(rgb),
      population: box.pixels.length / total,
    }
  })

  colors.sort(
    (a, b) =>
      b.population - a.population ||
      relativeLuminance(b.rgb) - relativeLuminance(a.rgb),
  )

  const merged: PaletteColor[] = []
  for (const color of colors) {
    const duplicate = merged.find((existing) => colorDistance(existing.rgb, color.rgb) < 24)
    if (duplicate) duplicate.population += color.population
    else merged.push(color)
  }

  return merged.sort(
    (a, b) =>
      b.population - a.population ||
      relativeLuminance(b.rgb) - relativeLuminance(a.rgb),
  )
}

export function paletteFromHexes(hexes: string[]): PaletteColor[] {
  const seen = new Set<string>()
  const colors: PaletteColor[] = []
  for (const hex of hexes) {
    const rgb = hexToRgb(hex)
    const canonical = rgbToHex(rgb)
    if (seen.has(canonical)) continue
    seen.add(canonical)
    colors.push({ hex: canonical, rgb, population: 0 })
  }
  return colors
}

export function pickContrastPair(palette: PaletteColor[]): {
  foreground: string
  background: string
} {
  if (palette.length === 0) return { foreground: '#141414', background: '#ffffff' }

  const sorted = [...palette].sort(
    (a, b) => relativeLuminance(a.rgb) - relativeLuminance(b.rgb),
  )
  const darkest = sorted[0].hex
  const lightest = sorted[sorted.length - 1].hex
  return { foreground: darkest, background: lightest }
}
