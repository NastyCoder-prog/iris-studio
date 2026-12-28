import { describe, expect, it } from 'vitest'
import { clampLoupePosition, mapClientPointToPixel, pickPixelColor } from './pick'

const data = new Uint8ClampedArray([
  255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 16, 32, 48, 128,
])

describe('pixel picking', () => {
  it('reads the RGB color at a pixel and ignores alpha', () => {
    expect(pickPixelColor(data, 2, 2, 0, 0)).toBe('#ff0000')
    expect(pickPixelColor(data, 2, 2, 1, 0)).toBe('#00ff00')
    expect(pickPixelColor(data, 2, 2, 0, 1)).toBe('#0000ff')
    expect(pickPixelColor(data, 2, 2, 1, 1)).toBe('#102030')
  })

  it('rejects out-of-bounds pixels and empty images', () => {
    expect(pickPixelColor(data, 2, 2, 2, 0)).toBeNull()
    expect(pickPixelColor(data, 2, 2, -1, 0)).toBeNull()
    expect(pickPixelColor(data, 0, 0, 0, 0)).toBeNull()
  })

  it('maps client coordinates onto image pixels with scaling', () => {
    const rect = { left: 100, top: 50, width: 400, height: 200 }
    expect(mapClientPointToPixel(100, 50, rect, 200, 100)).toEqual({ x: 0, y: 0 })
    expect(mapClientPointToPixel(299, 149, rect, 200, 100)).toEqual({ x: 99, y: 49 })
    expect(mapClientPointToPixel(499, 249, rect, 200, 100)).toEqual({ x: 199, y: 99 })
    expect(mapClientPointToPixel(99, 60, rect, 200, 100)).toBeNull()
    expect(mapClientPointToPixel(600, 60, rect, 200, 100)).toBeNull()
  })

  it('keeps the loupe inside the stage', () => {
    expect(clampLoupePosition(10, 10, 400, 300)).toEqual({ left: 64, top: 52 })
    expect(clampLoupePosition(500, 500, 400, 300)).toEqual({ left: 336, top: 284 })
    expect(clampLoupePosition(100, 100, 100, 60)).toEqual({ left: 50, top: 52 })
  })
})
