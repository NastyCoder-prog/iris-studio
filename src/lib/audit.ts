import { hexToRgb, hslToRgb, normalizeHex, rgbToHex, rgbToHsl } from './color'
import { simulateRgb, VISION_TYPES, type VisionType } from './colorblind'
import { deltaE2000, hexToLab, type Lab } from './deltae'

export type DeficitVision = Exclude<VisionType, 'normal'>

export const DEFICIT_VISIONS: DeficitVision[] = [
  'protanopia',
  'deuteranopia',
  'tritanopia',
  'achromatopsia',
]

/** CIEDE2000 thresholds used to grade a pair. */
export const INDISTINGUISHABLE_DELTA_E = 5
export const CONFUSABLE_DELTA_E = 12
export const SUBTLE_DELTA_E = 25
/** Target distance for a suggested fix — comfortably clear of the confusion zone. */
export const FIX_TARGET_DELTA_E = 20

export type AuditLevel = 'distinct' | 'subtle' | 'confusable' | 'indistinguishable'

export const AUDIT_LEVEL_LABELS: Record<AuditLevel, string> = {
  distinct: 'Clearly distinct',
  subtle: 'Subtle difference',
  confusable: 'Could be confused',
  indistinguishable: 'Near-identical',
}

export function auditLevel(deltaE: number): AuditLevel {
  if (deltaE >= SUBTLE_DELTA_E) return 'distinct'
  if (deltaE >= CONFUSABLE_DELTA_E) return 'subtle'
  if (deltaE >= INDISTINGUISHABLE_DELTA_E) return 'confusable'
  return 'indistinguishable'
}

export type PairAudit = {
  aIndex: number
  bIndex: number
  a: string
  b: string
  /** CIEDE2000 with normal color vision. */
  normal: number
  /** CIEDE2000 after simulating each color-vision deficiency. */
  deficits: Record<DeficitVision, number>
  /** The vision scenario in which the pair looks most alike. */
  worstVision: VisionType
  worstDeltaE: number
  level: AuditLevel
}

export type VisionSummary = {
  vision: VisionType
  label: string
  clashes: number
  worstDeltaE: number | null
}

export type PaletteAudit = {
  /** Every pair of distinct palette colors, most confusable first. */
  pairs: PairAudit[]
  flagged: number
  summaries: VisionSummary[]
  distinct: boolean
}

const SCENARIOS: VisionType[] = ['normal', ...DEFICIT_VISIONS]

function labFor(hex: string, vision: VisionType): Lab {
  if (vision === 'normal') return hexToLab(hex)
  return hexToLab(simulateHexForAudit(hex, vision))
}

function simulateHexForAudit(hex: string, vision: DeficitVision): string {
  return rgbToHex(simulateRgb(hexToRgb(hex), vision))
}

/** Perceptual distance between two colors as seen through one vision scenario. */
export function visionDistance(a: string, b: string, vision: VisionType): number {
  return deltaE2000(labFor(a, vision), labFor(b, vision))
}

function distanceBetweenLabs(first: Lab, second: Lab): number {
  return deltaE2000(first, second)
}

/** Checks every pair of colors for pairs that collapse together under normal or simulated color vision. */
export function auditPalette(colors: string[]): PaletteAudit {
  const hexes = colors
    .map((color) => normalizeHex(color))
    .filter((color): color is string => color !== null)

  const labs = Object.fromEntries(
    SCENARIOS.map((vision) => [vision, hexes.map((hex) => labFor(hex, vision))]),
  ) as Record<VisionType, Lab[]>

  const values: Record<VisionType, number[]> = {
    normal: [],
    protanopia: [],
    deuteranopia: [],
    tritanopia: [],
    achromatopsia: [],
  }
  const pairs: PairAudit[] = []

  for (let aIndex = 0; aIndex < hexes.length; aIndex += 1) {
    for (let bIndex = aIndex + 1; bIndex < hexes.length; bIndex += 1) {
      const a = hexes[aIndex]
      const b = hexes[bIndex]
      const normal = distanceBetweenLabs(labs.normal[aIndex], labs.normal[bIndex])
      values.normal.push(normal)

      const deficits = {} as Record<DeficitVision, number>
      let worstVision: VisionType = 'normal'
      let worstDeltaE = normal
      for (const vision of DEFICIT_VISIONS) {
        const distance = distanceBetweenLabs(labs[vision][aIndex], labs[vision][bIndex])
        deficits[vision] = distance
        values[vision].push(distance)
        if (distance < worstDeltaE) {
          worstDeltaE = distance
          worstVision = vision
        }
      }

      pairs.push({
        aIndex,
        bIndex,
        a,
        b,
        normal,
        deficits,
        worstVision,
        worstDeltaE,
        level: auditLevel(worstDeltaE),
      })
    }
  }

  pairs.sort(
    (first, second) =>
      first.worstDeltaE - second.worstDeltaE ||
      first.normal - second.normal ||
      first.aIndex - second.aIndex,
  )

  const summaries: VisionSummary[] = VISION_TYPES.map(({ id, label }) => {
    const list = values[id]
    return {
      vision: id,
      label,
      clashes: list.filter((value) => value < CONFUSABLE_DELTA_E).length,
      worstDeltaE: list.length > 0 ? Math.min(...list) : null,
    }
  })

  const flagged = pairs.filter((pair) => pair.worstDeltaE < CONFUSABLE_DELTA_E).length
  return { pairs, flagged, summaries, distinct: flagged === 0 }
}

export type ShadeFix = {
  hex: string
  /** Worst-case CIEDE2000 against the partner after the nudge. */
  deltaE: number
  worstVision: VisionType
  /** Signed change in HSL lightness (positive = lighter). */
  lightnessDelta: number
}

/** Minimum CIEDE2000 between two colors across normal vision and all simulations. */
export function closestApproach(a: string, b: string): { deltaE: number; vision: VisionType } {
  let best: { deltaE: number; vision: VisionType } = { deltaE: Infinity, vision: 'normal' }
  for (const vision of SCENARIOS) {
    const distance = visionDistance(a, b, vision)
    if (distance < best.deltaE) best = { deltaE: distance, vision }
  }
  return best
}

export type NeighbourDistance = { deltaE: number; vision: VisionType; hex: string }

/** Distance to the closest of several other colors: the smallest ΔE00 in any vision scenario. */
export function closestNeighbour(hex: string, others: string[]): NeighbourDistance {
  let best: NeighbourDistance = { deltaE: Infinity, vision: 'normal', hex: '' }
  for (const other of others) {
    const normalized = normalizeHex(other)
    if (!normalized || normalized === normalizeHex(hex)) continue
    const approach = closestApproach(hex, normalized)
    if (approach.deltaE < best.deltaE) best = { ...approach, hex: normalized }
  }
  return best
}

/**
 * Finds the closest lightness nudge (same hue and saturation) that makes `hex` safely distinct
 * from `partner` (ΔE00 ≥ target in every vision scenario) without creating a new confusable
 * pair with any other color in `paletteHexes` (ΔE00 ≥ CONFUSABLE_DELTA_E). When no shade
 * reaches the target, falls back to the shade with the best worst-case distance, provided it
 * improves on the current worst case.
 */
export function suggestShadeFix(
  hex: string,
  partner: string,
  paletteHexes: string[] = [],
  target = FIX_TARGET_DELTA_E,
): ShadeFix | null {
  const baseHex = normalizeHex(hex)
  const partnerHex = normalizeHex(partner)
  if (!baseHex || !partnerHex || baseHex === partnerHex) return null

  const currentPair = closestApproach(baseHex, partnerHex)
  if (currentPair.deltaE >= target) return null

  const others = [...new Set(paletteHexes.map((item) => normalizeHex(item)))].filter(
    (item): item is string => item !== null && item !== baseHex && item !== partnerHex,
  )
  const currentOther = others.length > 0 ? closestNeighbour(baseHex, others).deltaE : Infinity
  const currentWorst = Math.min(currentPair.deltaE, currentOther)

  const blocked = new Set<string>([baseHex, partnerHex, ...others])
  const hsl = rgbToHsl(hexToRgb(baseHex))
  type Candidate = ShadeFix & { shift: number; worst: number }
  let passing: Candidate | null = null
  let fallback: Candidate | null = null

  for (let l = 0; l <= 100; l += 0.5) {
    const shift = Math.abs(l - hsl.l)
    if (shift < 0.25) continue
    const candidateHex = rgbToHex(hslToRgb({ ...hsl, l }))
    if (blocked.has(candidateHex)) continue

    const pairApproach = closestApproach(candidateHex, partnerHex)
    const otherDistance =
      others.length > 0 ? closestNeighbour(candidateHex, others).deltaE : Infinity
    const worst = Math.min(pairApproach.deltaE, otherDistance)
    const candidate: Candidate = {
      hex: candidateHex,
      deltaE: pairApproach.deltaE,
      worstVision: pairApproach.vision,
      lightnessDelta: Math.round((l - hsl.l) * 10) / 10,
      shift,
      worst,
    }

    if (pairApproach.deltaE >= target && otherDistance >= CONFUSABLE_DELTA_E) {
      if (
        !passing ||
        shift < passing.shift - 1e-9 ||
        (Math.abs(shift - passing.shift) < 1e-9 && worst > passing.worst)
      ) {
        passing = candidate
      }
    } else if (
      !fallback ||
      worst > fallback.worst + 1e-9 ||
      (Math.abs(worst - fallback.worst) < 1e-9 && shift < fallback.shift)
    ) {
      fallback = candidate
    }
  }

  const chosen = passing ?? fallback
  if (!chosen) return null
  if (!passing && chosen.worst <= currentWorst + 0.5) return null

  return {
    hex: chosen.hex,
    deltaE: chosen.deltaE,
    worstVision: chosen.worstVision,
    lightnessDelta: chosen.lightnessDelta,
  }
}

export function suggestPairFixes(
  pair: PairAudit,
  paletteHexes: string[],
): { forA: ShadeFix | null; forB: ShadeFix | null } {
  if (pair.worstDeltaE >= CONFUSABLE_DELTA_E) return { forA: null, forB: null }
  return {
    forA: suggestShadeFix(pair.a, pair.b, paletteHexes),
    forB: suggestShadeFix(pair.b, pair.a, paletteHexes),
  }
}
