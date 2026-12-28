import { describe, expect, it } from 'vitest'
import { bestTextColor, hexToRgb, relativeLuminance } from './color'
import {
  buildRamp,
  GRADIENT_STOPS,
  isOklchInGamut,
  maxChroma,
  oklchToRgb,
  RAMP_STEPS,
  rampGradientCss,
  rgbToOklch,
} from './ramp'

function hueDifference(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360
  return diff > 180 ? 360 - diff : diff
}

describe('OKLCH conversion', () => {
  it('matches published OKLab reference values', () => {
    const white = rgbToOklch({ r: 255, g: 255, b: 255 })
    expect(white.l).toBeCloseTo(1, 2)
    expect(white.c).toBeLessThan(1e-6)

    const black = rgbToOklch({ r: 0, g: 0, b: 0 })
    expect(black.l).toBeCloseTo(0, 6)
    expect(black.c).toBeLessThan(1e-6)

    const red = rgbToOklch({ r: 255, g: 0, b: 0 })
    expect(red.l).toBeCloseTo(0.628, 3)
    expect(red.c).toBeCloseTo(0.2577, 3)
    expect(red.h).toBeCloseTo(29.23, 1)

    const green = rgbToOklch({ r: 0, g: 255, b: 0 })
    expect(green.l).toBeCloseTo(0.8664, 3)
    expect(green.c).toBeCloseTo(0.2948, 3)
    expect(green.h).toBeCloseTo(142.5, 1)

    const blue = rgbToOklch({ r: 0, g: 0, b: 255 })
    expect(blue.l).toBeCloseTo(0.452, 3)
    expect(blue.c).toBeCloseTo(0.3132, 3)
    expect(blue.h).toBeCloseTo(264.05, 1)
  })

  it('round-trips sRGB colors through OKLCH within one channel step', () => {
    const samples = ['#14130f', '#f4f1e8', '#2f36e0', '#e4572e', '#17a398', '#8a4fff', '#ffc857', '#6b7280']
    for (const hex of samples) {
      const rgb = hexToRgb(hex)
      const back = oklchToRgb(rgbToOklch(rgb))
      expect(Math.abs(back.r - rgb.r)).toBeLessThanOrEqual(1)
      expect(Math.abs(back.g - rgb.g)).toBeLessThanOrEqual(1)
      expect(Math.abs(back.b - rgb.b)).toBeLessThanOrEqual(1)
    }
  })

  it('reports grays as achromatic with zero hue', () => {
    const gray = rgbToOklch({ r: 128, g: 128, b: 128 })
    expect(gray.c).toBeLessThan(1e-6)
    expect(gray.h).toBe(0)
  })
})

describe('OKLCH gamut', () => {
  it('finds the largest in-gamut chroma and rejects larger values', () => {
    const limit = maxChroma(0.6, 264)
    expect(limit).toBeGreaterThan(0.1)
    expect(limit).toBeLessThan(0.42)
    expect(isOklchInGamut({ l: 0.6, c: limit, h: 264 })).toBe(true)
    expect(isOklchInGamut({ l: 0.6, c: limit + 0.02, h: 264 })).toBe(false)
  })

  it('shrinks the available chroma toward black and white', () => {
    expect(maxChroma(0.5, 264)).toBeGreaterThan(maxChroma(0.95, 264))
    expect(maxChroma(0, 264)).toBe(0)
    expect(maxChroma(1, 264)).toBe(0)
  })
})

describe('buildRamp', () => {
  const base = '#2f36e0'

  it('emits every standard step as a valid in-gamut hex', () => {
    const ramp = buildRamp(base)
    expect(ramp.map((item) => item.step)).toEqual([...RAMP_STEPS])
    expect(ramp).toHaveLength(11)
    for (const item of ramp) {
      expect(item.hex).toMatch(/^#[0-9a-f]{6}$/)
      const oklch = rgbToOklch(hexToRgb(item.hex))
      expect(oklch.c).toBeLessThanOrEqual(maxChroma(oklch.l, oklch.h) + 0.002)
    }
    expect(new Set(ramp.map((item) => item.hex)).size).toBe(11)
  })

  it('moves from light to dark monotonically', () => {
    const ramp = buildRamp(base)
    const lightness = ramp.map((item) => rgbToOklch(hexToRgb(item.hex)).l)
    for (let i = 1; i < lightness.length; i += 1) {
      expect(lightness[i]!).toBeLessThan(lightness[i - 1]!)
    }
    const luminance = ramp.map((item) => relativeLuminance(hexToRgb(item.hex)))
    for (let i = 1; i < luminance.length; i += 1) {
      expect(luminance[i]!).toBeLessThan(luminance[i - 1]!)
    }
    expect(ramp[0]!.step).toBe(50)
    expect(ramp[10]!.step).toBe(950)
  })

  it('keeps the base hue and softens chroma at both ends', () => {
    const source = rgbToOklch(hexToRgb(base))
    const ramp = buildRamp(base)
    const middle = ramp[5]!
    const middleOklch = rgbToOklch(hexToRgb(middle.hex))
    expect(middle.step).toBe(500)
    expect(middleOklch.c).toBeGreaterThan(rgbToOklch(hexToRgb(ramp[0]!.hex)).c)
    expect(middleOklch.c).toBeGreaterThan(rgbToOklch(hexToRgb(ramp[10]!.hex)).c)

    for (const item of ramp.slice(2, 9)) {
      const oklch = rgbToOklch(hexToRgb(item.hex))
      expect(oklch.c).toBeGreaterThan(0.05)
      expect(hueDifference(oklch.h, source.h)).toBeLessThan(2)
    }
  })

  it('produces pure grays from a gray and respects the step lightness targets', () => {
    const gray = buildRamp('#808080')
    for (const item of gray) {
      const rgb = hexToRgb(item.hex)
      expect(rgb.r).toBe(rgb.g)
      expect(rgb.g).toBe(rgb.b)
    }
    const targets = [0.975, 0.94, 0.885, 0.81, 0.72, 0.635, 0.55, 0.47, 0.395, 0.32, 0.24]
    gray.forEach((item, index) => {
      expect(rgbToOklch(hexToRgb(item.hex)).l).toBeCloseTo(targets[index]!, 2)
    })
  })

  it('is deterministic, accepts uppercase input, and rejects junk', () => {
    expect(buildRamp('#E4572E')).toEqual(buildRamp('#e4572e'))
    expect(() => buildRamp('not-a-color')).toThrow(/Invalid hex color/)
    expect(() => buildRamp('#12345')).toThrow(/Invalid hex color/)
  })

  it('offers readable label ink for every step', () => {
    for (const item of buildRamp('#17a398')) {
      const ink = bestTextColor(hexToRgb(item.hex))
      expect(ink === '#ffffff' || ink === '#000000').toBe(true)
      const ratio =
        (Math.max(relativeLuminance(hexToRgb(item.hex)), relativeLuminance(hexToRgb(ink))) + 0.05) /
        (Math.min(relativeLuminance(hexToRgb(item.hex)), relativeLuminance(hexToRgb(ink))) + 0.05)
      expect(ratio).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('rampGradientCss', () => {
  it('builds a three-stop linear gradient from the 200, 500 and 800 steps', () => {
    const ramp = buildRamp('#2f36e0')
    const byStep = Object.fromEntries(ramp.map((item) => [item.step, item.hex]))
    expect(GRADIENT_STOPS).toEqual([200, 500, 800])
    expect(rampGradientCss('#2f36e0')).toBe(
      `linear-gradient(90deg, ${byStep[200]} 0%, ${byStep[500]} 50%, ${byStep[800]} 100%)`,
    )
    expect(rampGradientCss('#2F36E0', 135)).toContain('linear-gradient(135deg, ')
  })

  it('rejects invalid colors like buildRamp does', () => {
    expect(() => rampGradientCss('nope')).toThrow(/Invalid hex color/)
  })
})
