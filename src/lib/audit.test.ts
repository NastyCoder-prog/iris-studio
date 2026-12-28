import { describe, expect, it } from 'vitest'
import {
  AUDIT_LEVEL_LABELS,
  CONFUSABLE_DELTA_E,
  DEFICIT_VISIONS,
  FIX_TARGET_DELTA_E,
  auditLevel,
  auditPalette,
  closestApproach,
  suggestPairFixes,
  suggestShadeFix,
  visionDistance,
} from './audit'
import { hexToRgb, rgbToHsl } from './color'
import { simulateHex } from './colorblind'
import { deltaE2000Hex } from './deltae'

describe('audit levels', () => {
  it('grades deltaE at the documented thresholds', () => {
    expect(auditLevel(40)).toBe('distinct')
    expect(auditLevel(25)).toBe('distinct')
    expect(auditLevel(24.9)).toBe('subtle')
    expect(auditLevel(12)).toBe('subtle')
    expect(auditLevel(11.9)).toBe('confusable')
    expect(auditLevel(5)).toBe('confusable')
    expect(auditLevel(4.9)).toBe('indistinguishable')
    expect(Object.keys(AUDIT_LEVEL_LABELS)).toHaveLength(4)
  })
})

describe('vision distances', () => {
  it('uses normal CIEDE2000 for normal vision', () => {
    expect(visionDistance('#d43c2a', '#128a5c', 'normal')).toBeCloseTo(
      deltaE2000Hex('#d43c2a', '#128a5c'),
      10,
    )
  })

  it('uses the simulated colors for deficient vision', () => {
    for (const vision of DEFICIT_VISIONS) {
      expect(visionDistance('#d43c2a', '#128a5c', vision)).toBeCloseTo(
        deltaE2000Hex(simulateHex('#d43c2a', vision), simulateHex('#128a5c', vision)),
        10,
      )
    }
  })
})

describe('auditPalette', () => {
  it('handles palettes that are too small to compare', () => {
    for (const palette of [[], ['#d43c2a']]) {
      const audit = auditPalette(palette)
      expect(audit.pairs).toEqual([])
      expect(audit.flagged).toBe(0)
      expect(audit.distinct).toBe(true)
      for (const summary of audit.summaries) {
        expect(summary.clashes).toBe(0)
        expect(summary.worstDeltaE).toBeNull()
      }
    }
  })

  it('covers every pair and every vision scenario', () => {
    const audit = auditPalette(['#d43c2a', '#128a5c', '#14130f', '#f2efe5'])
    expect(audit.pairs).toHaveLength(6)
    expect(audit.summaries.map((summary) => summary.vision)).toEqual([
      'normal',
      'protanopia',
      'deuteranopia',
      'tritanopia',
      'achromatopsia',
    ])
    for (const pair of audit.pairs) {
      const values = [pair.normal, ...DEFICIT_VISIONS.map((vision) => pair.deficits[vision])]
      expect(pair.worstDeltaE).toBe(Math.min(...values))
      expect(values).toContain(pair.worstDeltaE)
      expect(pair.level).toBe(auditLevel(pair.worstDeltaE))
    }
  })

  it('flags red and green that look alike without color', () => {
    const audit = auditPalette(['#d43c2a', '#128a5c'])
    expect(audit.distinct).toBe(false)
    expect(audit.flagged).toBe(1)
    const [pair] = audit.pairs
    expect(pair.normal).toBeGreaterThan(50)
    expect(pair.worstVision).toBe('achromatopsia')
    expect(pair.worstDeltaE).toBeLessThan(CONFUSABLE_DELTA_E)
    expect(pair.level).toBe('indistinguishable')
    const achromatopsia = audit.summaries.find((summary) => summary.vision === 'achromatopsia')
    const normal = audit.summaries.find((summary) => summary.vision === 'normal')
    expect(achromatopsia?.clashes).toBe(1)
    expect(normal?.clashes).toBe(0)
  })

  it('sorts pairs from most to least confusable', () => {
    const audit = auditPalette(['#777777', '#7a7a7a', '#7d7d7d', '#000000', '#ffffff'])
    const worst = audit.pairs.map((pair) => pair.worstDeltaE)
    expect(worst).toEqual([...worst].sort((a, b) => a - b))
    expect(audit.flagged).toBe(3)
    expect(audit.pairs[0].level).toBe('indistinguishable')
  })

  it('passes black and white under every vision scenario', () => {
    const audit = auditPalette(['#000000', '#ffffff'])
    expect(audit.distinct).toBe(true)
    expect(audit.flagged).toBe(0)
    expect(audit.pairs[0].worstDeltaE).toBeGreaterThan(90)
    expect(audit.pairs[0].level).toBe('distinct')
  })

  it('ignores invalid entries and normalizes hex casing', () => {
    const audit = auditPalette(['#D43C2A', 'not-a-color', '#128A5C'])
    expect(audit.pairs).toHaveLength(1)
    expect(audit.pairs[0].a).toBe('#d43c2a')
    expect(audit.pairs[0].b).toBe('#128a5c')
  })
})

describe('suggestShadeFix', () => {
  it('nudges a pair of near-identical grays apart to the fix target', () => {
    const fix = suggestShadeFix('#777777', '#7a7a7a')
    expect(fix).not.toBeNull()
    if (!fix) return
    expect(fix.hex).not.toBe('#777777')
    expect(fix.hex).not.toBe('#7a7a7a')
    expect(fix.deltaE).toBeGreaterThanOrEqual(FIX_TARGET_DELTA_E - 1e-6)
    expect(closestApproach(fix.hex, '#7a7a7a').deltaE).toBeCloseTo(fix.deltaE, 10)
    const rgb = hexToRgb(fix.hex)
    expect(rgb.r).toBe(rgb.g)
    expect(rgb.g).toBe(rgb.b)
    expect(fix.lightnessDelta).toBeLessThan(0)
  })

  it('keeps hue and saturation for chromatic colors', () => {
    const base = '#d43c2a'
    const fix = suggestShadeFix(base, '#128a5c', [base, '#128a5c'])
    expect(fix).not.toBeNull()
    if (!fix) return
    expect(fix.deltaE).toBeGreaterThanOrEqual(FIX_TARGET_DELTA_E - 1e-6)
    const before = rgbToHsl(hexToRgb(base))
    const after = rgbToHsl(hexToRgb(fix.hex))
    expect(Math.abs(after.s - before.s)).toBeLessThan(2)
    const hueGap = Math.min(Math.abs(after.h - before.h), 360 - Math.abs(after.h - before.h))
    expect(hueGap).toBeLessThan(3)
  })

  it('returns null when the pair is already clear', () => {
    expect(suggestShadeFix('#000000', '#ffffff')).toBeNull()
  })

  it('never suggests a hex that is already in use', () => {
    const first = suggestShadeFix('#777777', '#7a7a7a')
    expect(first).not.toBeNull()
    if (!first) return
    const others = ['#777777', '#7a7a7a', first.hex]
    const second = suggestShadeFix('#777777', '#7a7a7a', others)
    expect(second).not.toBeNull()
    if (!second) return
    expect(others).not.toContain(second.hex)
    expect(second.deltaE).toBeGreaterThanOrEqual(FIX_TARGET_DELTA_E - 1e-6)
  })

  it('keeps the new shade clear of the whole palette, not just its partner', () => {
    const palette = ['#283e8e', '#5743c0', '#184955', '#f99265', '#d1a8b0', '#b85996']
    const fix = suggestShadeFix('#283e8e', '#184955', palette)
    expect(fix).not.toBeNull()
    if (!fix) return
    expect(palette).not.toContain(fix.hex)
    expect(closestApproach(fix.hex, '#184955').deltaE).toBeGreaterThanOrEqual(
      FIX_TARGET_DELTA_E - 1e-6,
    )
    for (const other of palette) {
      if (other === '#283e8e' || other === '#184955') continue
      expect(closestApproach(fix.hex, other).deltaE).toBeGreaterThanOrEqual(CONFUSABLE_DELTA_E)
    }
  })

  it('returns null for unusable input', () => {
    expect(suggestShadeFix('nope', '#7a7a7a')).toBeNull()
    expect(suggestShadeFix('#777777', 'not-a-color')).toBeNull()
    expect(suggestShadeFix('#777777', '#777777')).toBeNull()
    expect(suggestShadeFix('#777777', '#7a7a7a', ['#123456'])).not.toBeNull()
  })
})

describe('suggestPairFixes', () => {
  it('offers no fixes for a distinct pair', () => {
    const audit = auditPalette(['#000000', '#ffffff'])
    expect(suggestPairFixes(audit.pairs[0], ['#000000', '#ffffff'])).toEqual({
      forA: null,
      forB: null,
    })
  })

  it('offers a fix for each side of a confusable pair', () => {
    const palette = ['#777777', '#7a7a7a']
    const audit = auditPalette(palette)
    const fixes = suggestPairFixes(audit.pairs[0], palette)
    for (const fix of [fixes.forA, fixes.forB]) {
      expect(fix).not.toBeNull()
      if (!fix) continue
      expect(fix.deltaE).toBeGreaterThanOrEqual(FIX_TARGET_DELTA_E - 1e-6)
      expect(palette).not.toContain(fix.hex)
    }
    expect(fixes.forA?.hex).not.toBe(fixes.forB?.hex)
  })
})
