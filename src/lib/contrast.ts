import {
  contrastRatio,
  hexToRgb,
  hslToRgb,
  normalizeHex,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
  type RGB,
} from './color'

export type WcagReport = {
  aaNormal: boolean
  aaLarge: boolean
  aaaNormal: boolean
  aaaLarge: boolean
}

export type ContrastReport = {
  foreground: string
  background: string
  ratio: number
  wcag: WcagReport
}

export function rateContrast(ratio: number): WcagReport {
  return {
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
    aaaLarge: ratio >= 4.5,
  }
}

export function contrastReport(foreground: string, background: string): ContrastReport | null {
  const fg = normalizeHex(foreground)
  const bg = normalizeHex(background)
  if (!fg || !bg) return null
  const ratio = contrastRatio(hexToRgb(fg), hexToRgb(bg))
  return {
    foreground: fg,
    background: bg,
    ratio,
    wcag: rateContrast(ratio),
  }
}

export function formatRatio(ratio: number): string {
  return `${ratio.toFixed(2)}:1`
}

export function contrastSummary(report: ContrastReport): string {
  const checks = [
    ['AA body', report.wcag.aaNormal],
    ['AAA body', report.wcag.aaaNormal],
    ['AA large', report.wcag.aaLarge],
    ['AAA large', report.wcag.aaaLarge],
  ] as const
  const grades = checks.map(([label, pass]) => `${label} ${pass ? 'pass' : 'fail'}`).join(', ')
  return `Text ${report.foreground} on ${report.background} — ${formatRatio(report.ratio)} · ${grades}`
}

export type ColorSuggestion = {
  hex: string
  ratio: number
  grade: 'AA' | 'AAA'
}

const PASSING_AA = 4.5
const PASSING_AAA = 7

function rgbDistanceSq(a: RGB, b: RGB): number {
  return (a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2
}

function nearestPassingShade(
  baseHex: string,
  againstRgb: RGB,
  target: number,
): { hex: string; rgb: RGB; ratio: number } | null {
  const baseRgb = hexToRgb(baseHex)
  const againstLum = relativeLuminance(againstRgb)
  const ratioFor = (rgb: RGB) => {
    const lum = relativeLuminance(rgb)
    return (Math.max(lum, againstLum) + 0.05) / (Math.min(lum, againstLum) + 0.05)
  }
  const current = ratioFor(baseRgb)
  if (current >= target) return { hex: baseHex, rgb: baseRgb, ratio: current }

  const hsl = rgbToHsl(baseRgb)
  let best: { hex: string; rgb: RGB; ratio: number; distance: number } | null = null

  for (let l = 0; l <= 100; l += 0.25) {
    const rgb = hslToRgb({ ...hsl, l })
    const hex = rgbToHex(rgb)
    const rounded = hexToRgb(hex)
    const ratio = ratioFor(rounded)
    if (ratio < target) continue
    const distance = rgbDistanceSq(rounded, baseRgb)
    if (!best || distance < best.distance) {
      best = { hex, rgb: rounded, ratio, distance }
    }
  }

  return best ? { hex: best.hex, rgb: best.rgb, ratio: best.ratio } : null
}

export function nearestAccessibleShade(
  base: string,
  against: string,
  target = PASSING_AA,
): ColorSuggestion | null {
  const baseHex = normalizeHex(base)
  const againstHex = normalizeHex(against)
  if (!baseHex || !againstHex) return null
  const match = nearestPassingShade(baseHex, hexToRgb(againstHex), target)
  if (!match) return null
  return {
    hex: match.hex,
    ratio: match.ratio,
    grade: target >= PASSING_AAA ? 'AAA' : 'AA',
  }
}

export function suggestAccessibleShades(
  base: string,
  against: string,
): ColorSuggestion[] {
  const baseHex = normalizeHex(base)
  const againstHex = normalizeHex(against)
  if (!baseHex || !againstHex) return []
  const againstRgb = hexToRgb(againstHex)
  const suggestions: ColorSuggestion[] = []
  for (const [target, grade] of [
    [PASSING_AA, 'AA'],
    [PASSING_AAA, 'AAA'],
  ] as const) {
    const match = nearestPassingShade(baseHex, againstRgb, target)
    if (!match) continue
    const existing = suggestions.find((item) => item.hex === match.hex)
    if (existing) existing.grade = 'AAA'
    else suggestions.push({ hex: match.hex, ratio: match.ratio, grade })
  }
  return suggestions
}
