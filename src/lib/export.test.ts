import { describe, expect, it } from 'vitest'
import { hexToRgb } from './color'
import { contrastReport, formatRatio, rateContrast } from './contrast'
import {
  buildPaletteDocument,
  toAndroidXml,
  toCss,
  toDesignTokens,
  toJson,
  toRampsCss,
  toScss,
  toSvgCard,
  toSwatchList,
  toSwift,
  toTailwind,
} from './export'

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

describe('extra export formats', () => {
  it('writes SCSS variables', () => {
    expect(toScss(palette)).toBe('$iris-1: #14130f;\n$iris-2: #f4f1e8;\n')
  })

  it('writes Android color resources with full alpha', () => {
    const xml = toAndroidXml(palette)
    expect(xml).toContain('<color name="iris_1">#FF14130F</color>')
    expect(xml).toContain('<color name="iris_2">#FFF4F1E8</color>')
    expect(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>')).toBe(true)
  })

  it('writes Swift UIColor extensions', () => {
    const swift = toSwift(palette)
    expect(swift).toContain('import UIKit')
    expect(swift).toContain('static let iris1 = UIColor(red: 0.078, green: 0.075, blue: 0.059, alpha: 1.0)')
    expect(swift).toContain('/// #f4f1e8')
  })

  it('writes a standalone SVG palette card', () => {
    const svg = toSvgCard(palette, 'Summer <draft>')
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
    expect(svg).toContain('fill="#14130f"')
    expect(svg).toContain('fill="#f4f1e8"')
    expect(svg).toContain('>#14130f</text>')
    expect(svg).toContain('Summer &lt;draft&gt;')
    expect(svg).toContain('60%')
    expect(svg.match(/<rect x=/g)?.length).toBe(2)
  })

  it('writes an 11-step CSS ramp for every palette color', () => {
    const css = toRampsCss(palette)
    expect(css.startsWith(':root {\n')).toBe(true)
    expect(css.trimEnd().endsWith('}')).toBe(true)
    expect(css).toContain('--iris-1-50: #')
    expect(css).toContain('--iris-1-950: #')
    expect(css).toContain('--iris-2-500: #')
    expect(css).not.toContain('--iris-3-')
    const variableLines = css.split('\n').filter((line) => line.trim().startsWith('--iris-'))
    expect(variableLines).toHaveLength(22)
    expect(css).toContain('\n\n')
    const sampleColor = css
      .split('\n')
      .find((line) => line.includes('--iris-1-500:'))
    expect(sampleColor).toMatch(/^  --iris-1-500: #[0-9a-f]{6};$/)
  })

  it('writes W3C Design Tokens JSON with base colors and ramps', () => {
    const text = toDesignTokens(palette, 'Poster')
    const document = JSON.parse(text) as {
      $schema: string
      $description?: string
      color: {
        $type: string
        [key: string]: unknown
      }
    }
    expect(document.$schema).toBe('https://design-tokens.org/schema.json')
    expect(document.$description).toBe('Poster')
    expect(document.color.$type).toBe('color')
    const color = document.color as Record<string, Record<string, unknown>>
    expect((color['iris-1'] as { $value: string }).$value).toBe('#14130f')
    expect((color['iris-1'] as { $description: string }).$description).toContain('swatch 1')
    expect((color['iris-1'] as { $description: string }).$description).toContain('60%')
    expect((color['iris-2'] as { $value: string }).$value).toBe('#f4f1e8')
    const ramps = color.ramps as Record<string, Record<string, { $value: string }>>
    expect(Object.keys(ramps['iris-1']!)).toHaveLength(11)
    expect(Object.keys(ramps['iris-2']!)).toHaveLength(11)
    expect(ramps['iris-1']!['50']!.$value).toMatch(/^#[0-9a-f]{6}$/)
    expect(ramps['iris-1']!['950']!.$value).toMatch(/^#[0-9a-f]{6}$/)
    expect(text.endsWith('\n')).toBe(true)
  })

  it('omits the token set description when no name is given', () => {
    expect(JSON.parse(toDesignTokens(palette))).not.toHaveProperty('$description')
    expect(JSON.parse(toDesignTokens(palette, '   '))).not.toHaveProperty('$description')
  })

  it('lays out eight colors in a four-column grid', () => {
    const many = Array.from({ length: 8 }, (_, index) => ({
      hex: `#00000${index}`,
      rgb: hexToRgb(`#00000${index}`),
      population: 0,
    }))
    const svg = toSvgCard(many)
    expect(svg.match(/<rect x=/g)?.length).toBe(8)
    expect(svg).toContain('width="900"')
    const heights = [...svg.matchAll(/<rect x="[\d.]+" y="([\d.]+)"/g)].map((m) => m[1])
    expect(new Set(heights).size).toBe(2)
  })
})
