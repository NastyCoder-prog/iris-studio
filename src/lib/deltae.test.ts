import { describe, expect, it } from 'vitest'
import { deltaE2000, deltaE2000Hex, rgbToLab, type Lab } from './deltae'

// Reference pairs from Sharma, Wu & Dalal (2005), "The CIEDE2000 Color-Difference Formula".
const REFERENCE: [Lab, Lab, number][] = [
  [{ L: 50, a: 2.6772, b: -79.7751 }, { L: 50, a: 0, b: -82.7485 }, 2.0425],
  [{ L: 50, a: 3.1571, b: -77.2803 }, { L: 50, a: 0, b: -82.7485 }, 2.8615],
  [{ L: 50, a: 2.8361, b: -74.02 }, { L: 50, a: 0, b: -82.7485 }, 3.4412],
  [{ L: 50, a: -1.3802, b: -84.2814 }, { L: 50, a: 0, b: -82.7485 }, 1.0],
  [{ L: 50, a: 0, b: 0 }, { L: 50, a: -1, b: 2 }, 2.3669],
  [{ L: 50, a: -1, b: 2 }, { L: 50, a: 0, b: 0 }, 2.3669],
  [{ L: 50, a: 2.49, b: -0.001 }, { L: 50, a: -2.49, b: 0.0011 }, 7.2195],
  [{ L: 50, a: -0.001, b: 2.49 }, { L: 50, a: 0.0009, b: -2.49 }, 4.8045],
  [{ L: 50, a: -0.001, b: 2.49 }, { L: 50, a: 0.0011, b: -2.49 }, 4.7461],
  [{ L: 50, a: 2.5, b: 0 }, { L: 50, a: 0, b: -2.5 }, 4.3065],
  [{ L: 50, a: 2.5, b: 0 }, { L: 73, a: 25, b: -18 }, 27.1492],
  [{ L: 50, a: 2.5, b: 0 }, { L: 61, a: -5, b: 29 }, 22.8977],
  [{ L: 50, a: 2.5, b: 0 }, { L: 56, a: -27, b: -3 }, 31.903],
  [{ L: 50, a: 2.5, b: 0 }, { L: 58, a: 24, b: 15 }, 19.4535],
  [{ L: 50, a: 2.5, b: 0 }, { L: 50, a: 3.2972, b: 0 }, 1.0],
  [{ L: 50, a: 2.5, b: 0 }, { L: 50, a: 1.8634, b: 0.5757 }, 1.0],
  [{ L: 60.2574, a: -34.0099, b: 36.2677 }, { L: 60.4626, a: -34.1751, b: 39.4387 }, 1.2644],
  [{ L: 63.0109, a: -31.0961, b: -5.8663 }, { L: 62.8187, a: -29.7946, b: -4.0864 }, 1.263],
  [{ L: 61.2901, a: 3.7196, b: -5.3901 }, { L: 61.4292, a: 2.248, b: -4.962 }, 1.8731],
  [{ L: 35.0831, a: -44.1164, b: 3.7933 }, { L: 35.0232, a: -40.0716, b: 1.5901 }, 1.8645],
  [{ L: 22.7233, a: 20.0904, b: -46.694 }, { L: 23.0331, a: 14.973, b: -42.5619 }, 2.0373],
  [{ L: 36.4612, a: 47.858, b: 18.3852 }, { L: 36.2715, a: 50.5065, b: 21.2231 }, 1.4146],
  [{ L: 90.8027, a: -2.0831, b: 1.441 }, { L: 91.1528, a: -1.6435, b: 0.0447 }, 1.4441],
  [{ L: 6.7747, a: -0.2908, b: -2.4247 }, { L: 5.8714, a: -0.0985, b: -2.2286 }, 0.6377],
  [{ L: 2.0776, a: 0.0795, b: -1.135 }, { L: 0.9033, a: -0.0636, b: -0.5514 }, 0.9082],
]

describe('CIEDE2000', () => {
  it.each(REFERENCE)('matches the reference pair %#', (first, second, expected) => {
    expect(deltaE2000(first, second)).toBeCloseTo(expected, 4)
  })

  it('is symmetric', () => {
    for (const [first, second] of REFERENCE) {
      expect(deltaE2000(first, second)).toBeCloseTo(deltaE2000(second, first), 10)
    }
  })

  it('is zero for identical colors', () => {
    const lab = { L: 42, a: 31, b: -18 }
    expect(deltaE2000(lab, lab)).toBe(0)
  })
})

describe('sRGB to CIELAB', () => {
  it('maps white and black to the ends of L*', () => {
    const white = rgbToLab({ r: 255, g: 255, b: 255 })
    const black = rgbToLab({ r: 0, g: 0, b: 0 })
    expect(white.L).toBeCloseTo(100, 2)
    expect(white.a).toBeCloseTo(0, 1)
    expect(white.b).toBeCloseTo(0, 1)
    expect(black.L).toBeCloseTo(0, 5)
    expect(black.a).toBeCloseTo(0, 5)
    expect(black.b).toBeCloseTo(0, 5)
  })

  it('keeps red, green and blue in their expected quadrants', () => {
    const red = rgbToLab({ r: 255, g: 0, b: 0 })
    const green = rgbToLab({ r: 0, g: 255, b: 0 })
    const blue = rgbToLab({ r: 0, g: 0, b: 255 })
    expect(red.a).toBeGreaterThan(50)
    expect(red.b).toBeGreaterThan(30)
    expect(green.a).toBeLessThan(-50)
    expect(green.b).toBeGreaterThan(30)
    expect(blue.b).toBeLessThan(-50)
  })

  it('black and white are about 100 apart', () => {
    expect(deltaE2000Hex('#000000', '#ffffff')).toBeGreaterThan(95)
    expect(deltaE2000Hex('#000000', '#ffffff')).toBeLessThan(105)
  })
})
