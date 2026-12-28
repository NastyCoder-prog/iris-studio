import { describe, expect, it } from 'vitest'
import { contrastRatio, hexToRgb } from './color'
import {
  addPaletteColor,
  editPaletteColor,
  extractPalette,
  MAX_PALETTE_COLORS,
  movePaletteColor,
  PALETTE_SORTS,
  pickContrastPair,
  removePaletteColor,
  sortPalette,
  type PaletteColor,
} from './palette'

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

describe('locked colors', () => {
  it('keeps a locked swatch exact and fills the rest from the image', () => {
    const source = pixels([
      [255, 0, 0],
      [0, 0, 255],
    ])
    const palette = extractPalette(source, 2, { locked: ['#ff0000'] })
    expect(palette).toHaveLength(2)
    const red = palette.find((color) => color.hex === '#ff0000')
    expect(red).toBeDefined()
    expect(red?.population).toBeCloseTo(0.5, 2)
    expect(palette.find((color) => color.hex === '#0000ff')).toBeDefined()
  })

  it('keeps a locked swatch that is not in the image with zero coverage', () => {
    const source = pixels([[255, 0, 0]])
    const palette = extractPalette(source, 3, { locked: ['#123456'] })
    expect(palette).toHaveLength(2)
    const locked = palette.find((color) => color.hex === '#123456')
    expect(locked?.population).toBe(0)
    expect(palette.find((color) => color.hex === '#ff0000')?.population).toBeCloseTo(1, 5)
  })

  it('returns only locked swatches when every slot is locked', () => {
    const source = pixels([
      [255, 0, 0],
      [0, 0, 255],
    ])
    const palette = extractPalette(source, 2, {
      locked: ['#123456', '#abcdef'],
    })
    expect(palette.map((color) => color.hex).sort()).toEqual(['#123456', '#abcdef'])
  })

  it('ignores invalid and duplicate locked values', () => {
    const source = pixels([[0, 0, 0]])
    const palette = extractPalette(source, 3, {
      locked: ['nope', '#000000', '#000000'],
    })
    expect(palette).toHaveLength(1)
    expect(palette[0].hex).toBe('#000000')
    expect(palette[0].population).toBeCloseTo(1, 5)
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

describe('palette editing', () => {
  const base = [
    { hex: '#111111', rgb: hexToRgb('#111111'), population: 0.7 },
    { hex: '#eeeeee', rgb: hexToRgb('#eeeeee'), population: 0.3 },
  ]

  it('edits a swatch color while keeping its population', () => {
    const next = editPaletteColor(base, 0, '#FF0000')
    expect(next?.[0]).toEqual({
      hex: '#ff0000',
      rgb: hexToRgb('#ff0000'),
      population: 0.7,
    })
    expect(next?.[1]).toBe(base[1])
  })

  it('rejects edits to invalid or duplicate colors and bad indexes', () => {
    expect(editPaletteColor(base, 0, 'nope')).toBeNull()
    expect(editPaletteColor(base, 0, '#eeeeee')).toBeNull()
    expect(editPaletteColor(base, 9, '#123456')).toBeNull()
  })

  it('adds a custom color with zero population', () => {
    const next = addPaletteColor(base, '#ABC')
    expect(next).toHaveLength(3)
    expect(next?.[2]).toEqual({ hex: '#aabbcc', rgb: hexToRgb('#aabbcc'), population: 0 })
  })

  it('rejects duplicate, invalid and over-capacity additions', () => {
    expect(addPaletteColor(base, '#111111')).toBeNull()
    expect(addPaletteColor(base, 'zzz')).toBeNull()
    const full = Array.from({ length: MAX_PALETTE_COLORS }, (_, at) => ({
      hex: `#00000${at}`,
      rgb: hexToRgb(`#00000${at}`),
      population: 0,
    }))
    expect(addPaletteColor(full, '#ffffff')).toBeNull()
  })

  it('removes a swatch by index', () => {
    expect(removePaletteColor(base, 0).map((color) => color.hex)).toEqual(['#eeeeee'])
    expect(removePaletteColor(base, 5)).toHaveLength(2)
  })
})

describe('palette reordering', () => {
  const colors = ['#111111', '#222222', '#333333'].map((hex) => ({
    hex,
    rgb: hexToRgb(hex),
    population: 0,
  }))

  it('moves a swatch by offset', () => {
    expect(movePaletteColor(colors, 0, 1).map((color) => color.hex)).toEqual([
      '#222222',
      '#111111',
      '#333333',
    ])
    expect(movePaletteColor(colors, 2, -1).map((color) => color.hex)).toEqual([
      '#111111',
      '#333333',
      '#222222',
    ])
    expect(movePaletteColor(colors, 0, 2).map((color) => color.hex)).toEqual([
      '#222222',
      '#333333',
      '#111111',
    ])
  })

  it('returns the palette unchanged for out-of-range moves', () => {
    const same = movePaletteColor(colors, 0, -1)
    expect(same).toBe(colors)
    expect(movePaletteColor(colors, 2, 1)).toBe(colors)
    expect(movePaletteColor(colors, 9, 1)).toBe(colors)
  })
})

describe('sortPalette', () => {
  const make = (hex: string, population = 0): PaletteColor => ({
    hex,
    rgb: hexToRgb(hex),
    population,
  })

  it('orders by coverage, highest population first, without mutating the input', () => {
    const palette = [make('#0000ff', 0.1), make('#ff0000', 0.6), make('#00ff00', 0.3)]
    const snapshot = palette.map((color) => color.hex)
    expect(sortPalette(palette, 'coverage').map((color) => color.hex)).toEqual([
      '#ff0000',
      '#00ff00',
      '#0000ff',
    ])
    expect(palette.map((color) => color.hex)).toEqual(snapshot)
  })

  it('orders by hue and leaves neutrals at the end, dark to light', () => {
    const palette = [
      make('#808080'),
      make('#0000ff'),
      make('#ff0000'),
      make('#222222'),
      make('#00ff00'),
    ]
    expect(sortPalette(palette, 'hue').map((color) => color.hex)).toEqual([
      '#ff0000',
      '#00ff00',
      '#0000ff',
      '#222222',
      '#808080',
    ])
  })

  it('orders by lightness, darkest first', () => {
    const palette = [make('#ffffff'), make('#ff0000'), make('#000000'), make('#808080')]
    // #808080 sits a hair above pure red's 50% HSL lightness
    expect(sortPalette(palette, 'lightness').map((color) => color.hex)).toEqual([
      '#000000',
      '#ff0000',
      '#808080',
      '#ffffff',
    ])
  })

  it('keeps the existing order for ties, empty palettes and single colors', () => {
    const ties = [make('#ff0000'), make('#0000ff'), make('#00ff00')]
    expect(sortPalette(ties, 'coverage').map((color) => color.hex)).toEqual([
      '#ff0000',
      '#0000ff',
      '#00ff00',
    ])
    expect(sortPalette(ties, 'lightness').map((color) => color.hex)).toEqual([
      '#ff0000',
      '#0000ff',
      '#00ff00',
    ])
    expect(sortPalette([], 'hue')).toEqual([])
    expect(sortPalette([make('#123456')], 'lightness')).toHaveLength(1)
  })

  it('exposes the three sort options in display order', () => {
    expect(PALETTE_SORTS.map((item) => item.id)).toEqual(['coverage', 'hue', 'lightness'])
  })
})
