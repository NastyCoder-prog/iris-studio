import { hexToRgb, normalizeHex, relativeLuminance, rgbToHex, rgbToHsl, type RGB } from './color'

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
  options: { step?: number; maxSamples?: number; locked?: string[] } = {},
): PaletteColor[] {
  const requested = Math.max(1, Math.min(12, Math.floor(count)))
  const pixelCount = Math.floor(source.data.length / 4)
  const maxSamples = Math.max(1, options.maxSamples ?? 40000)
  const step = Math.max(
    1,
    Math.floor(options.step ?? Math.max(1, Math.round(pixelCount / maxSamples))),
  )

  const allPixels = samplePixels(source, step)
  if (allPixels.length === 0) return []

  type LockedColor = { hex: string; rgb: RGB; hits: number }
  const locked: LockedColor[] = []
  const seenLocked = new Set<string>()
  for (const input of options.locked ?? []) {
    const hex = normalizeHex(input)
    if (!hex || seenLocked.has(hex)) continue
    seenLocked.add(hex)
    locked.push({ hex, rgb: hexToRgb(hex), hits: 0 })
  }
  const lockedColors = locked.slice(0, requested)

  let pixels = allPixels
  if (lockedColors.length > 0) {
    const remaining: RGB[] = []
    for (const pixel of allPixels) {
      let nearest = -1
      let nearestDistance = Infinity
      for (let index = 0; index < lockedColors.length; index++) {
        const distance = colorDistance(pixel, lockedColors[index].rgb)
        if (distance < nearestDistance) {
          nearestDistance = distance
          nearest = index
        }
      }
      if (nearest >= 0 && nearestDistance < 40) lockedColors[nearest].hits += 1
      else remaining.push(pixel)
    }
    pixels = remaining
  }

  const total = allPixels.length
  const target = Math.max(0, requested - lockedColors.length)

  let boxes: Box[] = target > 0 && pixels.length > 0 ? [makeBox(pixels)] : []

  while (boxes.length < target) {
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

  const colors: PaletteColor[] = boxes.map((box) => {
    const rgb = averageColor(box.pixels)
    return {
      rgb,
      hex: rgbToHex(rgb),
      population: box.pixels.length / total,
    }
  })

  for (const item of lockedColors) {
    colors.push({
      rgb: item.rgb,
      hex: item.hex,
      population: item.hits / total,
    })
  }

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

export const MAX_PALETTE_COLORS = 8

export function editPaletteColor(
  palette: PaletteColor[],
  index: number,
  input: string,
): PaletteColor[] | null {
  const hex = normalizeHex(input)
  const current = palette[index]
  if (!hex || !current) return null
  if (hex !== current.hex && palette.some((color, at) => at !== index && color.hex === hex)) {
    return null
  }
  return palette.map((color, at) =>
    at === index ? { ...color, hex, rgb: hexToRgb(hex) } : color,
  )
}

export function addPaletteColor(palette: PaletteColor[], input: string): PaletteColor[] | null {
  if (palette.length >= MAX_PALETTE_COLORS) return null
  const hex = normalizeHex(input)
  if (!hex || palette.some((color) => color.hex === hex)) return null
  return [...palette, { hex, rgb: hexToRgb(hex), population: 0 }]
}

export function movePaletteColor(
  palette: PaletteColor[],
  index: number,
  offset: number,
): PaletteColor[] {
  const target = index + offset
  if (index < 0 || index >= palette.length || target < 0 || target >= palette.length) {
    return palette
  }
  if (target === index) return [...palette]
  const next = [...palette]
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  return next
}

export function removePaletteColor(palette: PaletteColor[], index: number): PaletteColor[] {
  return palette.filter((_, at) => at !== index)
}

export type PaletteSort = 'coverage' | 'hue' | 'lightness'

export const PALETTE_SORTS: { id: PaletteSort; label: string }[] = [
  { id: 'coverage', label: 'Coverage' },
  { id: 'hue', label: 'Hue' },
  { id: 'lightness', label: 'Lightness' },
]

export function sortPalette(palette: PaletteColor[], sort: PaletteSort): PaletteColor[] {
  const items = [...palette]
  if (sort === 'coverage') {
    return items.sort((a, b) => b.population - a.population)
  }
  if (sort === 'lightness') {
    return items.sort((a, b) => rgbToHsl(a.rgb).l - rgbToHsl(b.rgb).l)
  }
  const hueKey = (color: PaletteColor): number => {
    const hsl = rgbToHsl(color.rgb)
    return hsl.s < 6 ? 360 + hsl.l : hsl.h
  }
  return items.sort((a, b) => hueKey(a) - hueKey(b))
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
