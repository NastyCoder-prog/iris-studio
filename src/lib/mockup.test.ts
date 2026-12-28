import { describe, expect, it } from 'vitest'
import { contrastRatio, hexToRgb } from './color'
import { buildMockupPlan } from './mockup'

const palette = ['#283e8e', '#5743c0', '#184955', '#f99265', '#d1a8b0', '#b85996']

describe('mockup roles', () => {
  it('uses the lightest swatch for light theme and darkest for dark', () => {
    const light = buildMockupPlan(palette, 'light')
    const dark = buildMockupPlan(palette, 'dark')
    expect(light?.roles.background).toBe('#d1a8b0')
    expect(dark?.roles.background).toBe('#184955')
    expect(light?.roles.ink).not.toBe(dark?.roles.ink)
  })

  it('keeps accent text readable on the accent color', () => {
    const plan = buildMockupPlan(palette, 'light')
    expect(plan).not.toBeNull()
    const ratio = contrastRatio(
      hexToRgb(plan!.roles.accentText),
      hexToRgb(plan!.roles.accent),
    )
    expect(ratio).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps ink readable on the background', () => {
    const plan = buildMockupPlan(['#888888', '#999999'], 'light')
    expect(plan).not.toBeNull()
    const ratio = contrastRatio(
      hexToRgb(plan!.roles.ink),
      hexToRgb(plan!.roles.background),
    )
    expect(ratio).toBeGreaterThanOrEqual(4.5)
    expect(['#000000', '#ffffff']).toContain(plan!.roles.ink)
  })

  it('picks a chromatic accent over grays when available', () => {
    const plan = buildMockupPlan(['#ffffff', '#000000', '#888888', '#e63946'], 'light')
    expect(plan?.roles.accent).toBe('#e63946')
  })

  it('normalizes, deduplicates and rejects invalid input', () => {
    const plan = buildMockupPlan(['#FFF', '#ffffff', 'nope'], 'dark')
    expect(plan?.roles.background).toBe('#ffffff')
    expect(buildMockupPlan([], 'light')).toBeNull()
    expect(buildMockupPlan(['nope'], 'light')).toBeNull()
  })
})
