import { describe, expect, it } from 'vitest'
import {
  bestTextColor,
  contrastRatio,
  hexToRgb,
  hslToRgb,
  normalizeHex,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
} from './color'

describe('normalizeHex', () => {
  it('expands shorthand and lowercases', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc')
    expect(normalizeHex('2F36E0')).toBe('#2f36e0')
    expect(normalizeHex('  #fff  ')).toBe('#ffffff')
  })

  it('rejects malformed values', () => {
    expect(normalizeHex('#12')).toBeNull()
    expect(normalizeHex('#gggggg')).toBeNull()
    expect(normalizeHex('nope')).toBeNull()
  })
})

describe('rgb and hex conversion', () => {
  it('round-trips through hex', () => {
    const rgb = { r: 47, g: 54, b: 224 }
    expect(rgbToHex(rgb)).toBe('#2f36e0')
    expect(hexToRgb('#2f36e0')).toEqual(rgb)
  })

  it('clamps out-of-range channels', () => {
    expect(rgbToHex({ r: 300, g: -20, b: 128 })).toBe('#ff0080')
  })

  it('throws on invalid hex', () => {
    expect(() => hexToRgb('not-a-color')).toThrow()
  })
})

describe('hsl conversion', () => {
  it('converts primaries', () => {
    expect(rgbToHsl({ r: 255, g: 0, b: 0 })).toEqual({ h: 0, s: 100, l: 50 })
    expect(rgbToHsl({ r: 0, g: 255, b: 0 })).toEqual({ h: 120, s: 100, l: 50 })
    expect(rgbToHsl({ r: 0, g: 0, b: 255 })).toEqual({ h: 240, s: 100, l: 50 })
  })

  it('round-trips arbitrary colors within rounding tolerance', () => {
    for (const hex of ['#2f36e0', '#ff5b3a', '#1f6f6b', '#f8f4ff', '#14130f', '#ffd166']) {
      const rgb = hexToRgb(hex)
      expect(rgbToHex(hslToRgb(rgbToHsl(rgb)))).toBe(hex)
    }
  })

  it('handles grays without hue', () => {
    const gray = rgbToHsl({ r: 128, g: 128, b: 128 })
    expect(gray.h).toBe(0)
    expect(gray.s).toBe(0)
    expect(gray.l).toBeCloseTo(50.2, 1)
  })
})

describe('luminance and contrast', () => {
  it('knows black and white extremes', () => {
    expect(relativeLuminance({ r: 0, g: 0, b: 0 })).toBeCloseTo(0, 5)
    expect(relativeLuminance({ r: 255, g: 255, b: 255 })).toBeCloseTo(1, 5)
    expect(contrastRatio(hexToRgb('#000000'), hexToRgb('#ffffff'))).toBeCloseTo(21, 5)
  })

  it('matches known mid-gray contrast', () => {
    expect(contrastRatio(hexToRgb('#777777'), hexToRgb('#ffffff'))).toBeCloseTo(4.48, 2)
  })

  it('is symmetric', () => {
    const a = hexToRgb('#2f36e0')
    const b = hexToRgb('#ffd166')
    expect(contrastRatio(a, b)).toBeCloseTo(contrastRatio(b, a), 10)
  })

  it('picks the readable text color', () => {
    expect(bestTextColor({ r: 255, g: 255, b: 255 })).toBe('#000000')
    expect(bestTextColor({ r: 0, g: 0, b: 0 })).toBe('#ffffff')
    expect(bestTextColor(hexToRgb('#2f36e0'))).toBe('#ffffff')
    expect(bestTextColor(hexToRgb('#ffd166'))).toBe('#000000')
  })
})
