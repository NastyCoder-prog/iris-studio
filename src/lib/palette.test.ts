import { describe, expect, it } from 'vitest'
import { contrastRatio, hexToRgb } from './color'
import { extractPalette, pickContrastPair } from './palette'

function pixels(colors: number[][], repeats = 50) {
  const data: number[] = []
  for (const [r, g, b, a = 255] of colors) {
    for (let i = 0; i < repeats; i++) data.push(r, g, b, a)
  }
  return { data: new Uint8ClampedArray(data) }
}

describe('extractPalette', () => {
  it('finds two dominant colors and their share', () => {
    const source = pixels([
      [255, 0, 0],
      [0, 0, 255],
    ])
    const palette = extractPalette(source, 2)
    expect(palette).toHaveLength(2)
    expect(palette.map((color) => color.hex).sort()).toEqual(['#0000ff', '#ff0000'])
    expect(palette[0].population).toBeCloseTo(0.5, 2)
    expect(palette[1].population).toBeCloseTo(0.5, 2)
  })

  it('returns the average for a single swatch', () => {
    const source = pixels([[100, 100, 100]])
    const palette = extractPalette(source, 4)
    expect(palette).toHaveLength(1)
    expect(palette[0].hex).toBe('#646464')
    expect(palette[0].population).toBe(1)
  })

  it('ignores transparent pixels', () => {
    const source = pixels([
      [255, 255, 255, 0],
      [0, 0, 0, 255],
    ])
    const palette = extractPalette(source, 3)
    expect(palette).toHaveLength(1)
    expect(palette[0].hex).toBe('#000000')
  })

  it('returns an empty palette for empty or transparent input', () => {
    expect(extractPalette({ data: new Uint8ClampedArray() }, 4)).toEqual([])
    expect(extractPalette(pixels([[255, 0, 0, 0]]), 4)).toEqual([])
  })

  it('handles a photo-like spread without duplicates', () => {
    const colors: number[][] = []
    for (let r = 0; r <= 255; r += 51) {
      for (let g = 0; g <= 255; g += 51) {
        for (let b = 0; b <= 255; b += 51) {
          colors.push([r, g, b])
        }
      }
    }
    const palette = extractPalette(pixels(colors, 3), 6)
    expect(palette.length).toBeGreaterThanOrEqual(4)
    expect(palette.length).toBeLessThanOrEqual(6)
    const hexes = palette.map((color) => color.hex)
    expect(new Set(hexes).size).toBe(hexes.length)
    const total = palette.reduce((sum, color) => sum + color.population, 0)
    expect(total).toBeCloseTo(1, 5)
  })

  it('orders lighter swatches first on equal population', () => {
    const source = pixels([
      [0, 0, 0],
      [255, 255, 255],
      [255, 255, 255],
      [255, 255, 255],
    ])
    const palette = extractPalette(source, 2)
    expect(palette).toHaveLength(2)
    expect(palette[0].hex).toBe('#ffffff')
    expect(palette[0].population + palette[1].population).toBeCloseTo(1, 5)
  })
})

describe('pickContrastPair', () => {
  it('picks the darkest and lightest swatches', () => {
    const palette = extractPalette(
      pixels([
        [10, 10, 10],
        [250, 250, 250],
      ]),
      2,
    )
    const pair = pickContrastPair(palette)
    expect(pair.foreground).toBe('#0a0a0a')
    expect(pair.background).toBe('#fafafa')
  })

  it('picks a high-contrast pair from three swatches', () => {
    const palette = extractPalette(
      pixels([
        [10, 10, 10],
        [120, 120, 120],
        [250, 250, 250],
      ]),
      3,
    )
    const pair = pickContrastPair(palette)
    expect(pair.background).toBe('#fafafa')
    const ratio = contrastRatio(hexToRgb(pair.foreground), hexToRgb(pair.background))
    expect(ratio).toBeGreaterThan(10)
  })

  it('falls back to a readable default', () => {
    expect(pickContrastPair([])).toEqual({ foreground: '#141414', background: '#ffffff' })
  })
})
