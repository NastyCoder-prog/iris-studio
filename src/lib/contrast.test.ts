import { describe, expect, it } from 'vitest'
import { contrastRatio, hexToRgb } from './color'
import {
  contrastReport,
  contrastSummary,
  nearestAccessibleShade,
  suggestAccessibleShades,
} from './contrast'

describe('accessible shade suggestions', () => {
  it('finds an AA shade for low-contrast text', () => {
    const suggestion = nearestAccessibleShade('#999999', '#ffffff', 4.5)
    expect(suggestion).not.toBeNull()
    expect(suggestion?.hex).not.toBe('#999999')
    expect(suggestion?.grade).toBe('AA')
    const ratio = contrastRatio(hexToRgb(suggestion!.hex), hexToRgb('#ffffff'))
    expect(ratio).toBeGreaterThanOrEqual(4.5)
    expect(suggestion?.ratio).toBeCloseTo(ratio, 5)
  })

  it('returns the color itself when it already passes', () => {
    const suggestion = nearestAccessibleShade('#000000', '#ffffff', 7)
    expect(suggestion).toEqual({ hex: '#000000', ratio: 21, grade: 'AAA' })
  })

  it('keeps hue and picks the closest passing shade', () => {
    const [aa, aaa] = suggestAccessibleShades('#ff6b5a', '#ffffff')
    expect(aa?.grade).toBe('AA')
    expect(aaa?.grade).toBe('AAA')
    const aaRatio = contrastRatio(hexToRgb(aa.hex), hexToRgb('#ffffff'))
    const aaaRatio = contrastRatio(hexToRgb(aaa.hex), hexToRgb('#ffffff'))
    expect(aaRatio).toBeGreaterThanOrEqual(4.5)
    expect(aaRatio).toBeLessThan(7)
    expect(aaaRatio).toBeGreaterThanOrEqual(7)
    const rgb = hexToRgb(aa.hex)
    expect(rgb.r).toBeGreaterThan(rgb.b + 40)
  })

  it('suggests lighter text for dark backgrounds', () => {
    const [aa] = suggestAccessibleShades('#1a1a2e', '#111144')
    expect(aa).toBeDefined()
    const ratio = contrastRatio(hexToRgb(aa.hex), hexToRgb('#111144'))
    expect(ratio).toBeGreaterThanOrEqual(4.5)
  })

  it('can move a light background darker when no lighter shade passes', () => {
    const [aa] = suggestAccessibleShades('#d1a8b0', '#a08090')
    expect(aa).toBeDefined()
    const ratio = contrastRatio(hexToRgb(aa.hex), hexToRgb('#a08090'))
    expect(ratio).toBeGreaterThanOrEqual(4.5)
    expect(ratio).toBeLessThan(7)
  })

  it('returns an empty list for invalid colors', () => {
    expect(suggestAccessibleShades('nope', '#ffffff')).toEqual([])
    expect(nearestAccessibleShade('#123456', 'zzz')).toBeNull()
  })

  it('returns null when even black and white cannot reach the target', () => {
    const mid = '#777777'
    expect(nearestAccessibleShade(mid, '#767676', 7)).toBeNull()
  })
})

describe('contrast summary', () => {
  it('lists every WCAG grade when the pair passes', () => {
    const report = contrastReport('#000000', '#ffffff')!
    expect(contrastSummary(report)).toBe(
      'Text #000000 on #ffffff — 21.00:1 · AA body pass, AAA body pass, AA large pass, AAA large pass',
    )
  })

  it('marks failing grades and keeps the exact ratio', () => {
    const report = contrastReport('#cccccc', '#ffffff')!
    expect(contrastSummary(report)).toBe(
      'Text #cccccc on #ffffff — 1.61:1 · AA body fail, AAA body fail, AA large fail, AAA large fail',
    )
  })

  it('normalizes colors and handles large-only passes', () => {
    const report = contrastReport('#808080', '#FFF')!
    expect(report.foreground).toBe('#808080')
    expect(contrastSummary(report)).toContain('AA large pass')
    expect(contrastSummary(report)).toContain('AA body fail')
  })
})
