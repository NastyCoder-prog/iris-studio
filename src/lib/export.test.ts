import { describe, expect, it } from 'vitest'
import { hexToRgb } from './color'
import { contrastReport, formatRatio, rateContrast } from './contrast'
import { buildPaletteDocument, toCss, toJson, toSwatchList, toTailwind } from './export'

const palette = [
  { hex: '#14130f', rgb: hexToRgb('#14130f'), population: 0.6 },
  { hex: '#f4f1e8', rgb: hexToRgb('#f4f1e8'), population: 0.4 },
]

describe('contrast helpers', () => {
  it('rates ratios against WCAG thresholds', () => {
    expect(rateContrast(21)).toEqual({
      aaNormal: true,
      aaLarge: true,
      aaaNormal: true,
      aaaLarge: true,
    })
    expect(rateContrast(4)).toEqual({
      aaNormal: false,
      aaLarge: true,
      aaaNormal: false,
      aaaLarge: false,
    })
    expect(rateContrast(2)).toEqual({
      aaNormal: false,
      aaLarge: false,
      aaaNormal: false,
      aaaLarge: false,
    })
  })

  it('builds a report and rejects bad input', () => {
    const report = contrastReport('#14130f', '#f4f1e8')
    expect(report).not.toBeNull()
    expect(report!.ratio).toBeGreaterThan(15)
    expect(report!.foreground).toBe('#14130f')
    expect(contrastReport('nope', '#ffffff')).toBeNull()
    expect(formatRatio(7.1234)).toBe('7.12:1')
  })
})

describe('palette exports', () => {
  it('writes CSS custom properties', () => {
    expect(toCss(palette)).toBe(
      ':root {\n  --iris-1: #14130f;\n  --iris-2: #f4f1e8;\n}\n',
    )
  })

  it('writes Tailwind theme variables', () => {
    expect(toTailwind(palette)).toBe(
      '@theme {\n  --color-iris-1: #14130f;\n  --color-iris-2: #f4f1e8;\n}\n',
    )
  })

  it('writes a swatch list', () => {
    expect(toSwatchList(palette)).toBe('#14130f  60%\n#f4f1e8  40%')
  })

  it('builds a versioned JSON document with tokens and contrast', () => {
    const document = buildPaletteDocument(palette, {
      name: 'Poster',
      contrast: contrastReport('#14130f', '#f4f1e8'),
    })
    expect(document.version).toBe(1)
    expect(document.name).toBe('Poster')
    expect(document.colors[0]).toMatchObject({
      name: 'iris-1',
      hex: '#14130f',
      rgb: { r: 20, g: 19, b: 15 },
      population: 0.6,
    })
    expect(document.colors[0].hsl).toEqual({ h: 48, s: 14, l: 7 })
    expect(document.contrast?.foreground).toBe('#14130f')
    expect(document.contrast?.ratio).toBeGreaterThan(15)

    const parsed = JSON.parse(toJson(document))
    expect(parsed.colors).toHaveLength(2)
    expect(parsed.contrast.background).toBe('#f4f1e8')
  })
})
