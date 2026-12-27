import { describe, expect, it } from 'vitest'
import { hexToRgb } from './color'
import { isVisionType, simulateHex, simulatePixels, simulateRgb } from './colorblind'

describe('vision simulation', () => {
  it('leaves colors unchanged for normal vision', () => {
    const rgb = hexToRgb('#2f36e0')
    expect(simulateRgb(rgb, 'normal')).toEqual(rgb)
  })

  it('produces gray for achromatopsia', () => {
    const result = simulateRgb(hexToRgb('#ff5b3a'), 'achromatopsia')
    expect(result.r).toBe(result.g)
    expect(result.g).toBe(result.b)
  })

  it('changes red and green for protanopia and deuteranopia', () => {
    const red = hexToRgb('#ff0000')
    const green = hexToRgb('#00ff00')
    for (const type of ['protanopia', 'deuteranopia'] as const) {
      const seenRed = simulateRgb(red, type)
      const seenGreen = simulateRgb(green, type)
      expect(seenRed).not.toEqual(red)
      expect(seenGreen).not.toEqual(green)
      const distance = Math.hypot(
        seenRed.r - seenGreen.r,
        seenRed.g - seenGreen.g,
        seenRed.b - seenGreen.b,
      )
      expect(distance).toBeLessThan(
        Math.hypot(red.r - green.r, red.g - green.g, red.b - green.b),
      )
    }
  })

  it('round-trips hex simulation', () => {
    expect(simulateHex('#ff0000', 'achromatopsia')).toBe('#7f7f7f')
    expect(simulateHex('#ffffff', 'normal')).toBe('#ffffff')
  })

  it('transforms pixel buffers and keeps alpha', () => {
    const data = new Uint8ClampedArray([255, 0, 0, 200, 0, 255, 0, 128])
    const output = simulatePixels(data, 'achromatopsia')
    expect(output[0]).toBe(output[1])
    expect(output[1]).toBe(output[2])
    expect(output[3]).toBe(200)
    expect(output[7]).toBe(128)
    expect(data[0]).toBe(255)
  })

  it('copies pixels unchanged for normal vision', () => {
    const data = new Uint8ClampedArray([10, 20, 30, 40])
    const output = simulatePixels(data, 'normal')
    expect(Array.from(output)).toEqual([10, 20, 30, 40])
    expect(output).not.toBe(data)
  })

  it('validates vision type strings', () => {
    expect(isVisionType('deuteranopia')).toBe(true)
    expect(isVisionType('nope')).toBe(false)
  })
})
