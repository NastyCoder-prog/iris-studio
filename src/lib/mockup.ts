import {
  bestTextColor,
  contrastRatio,
  hexToRgb,
  normalizeHex,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
} from './color'

export type MockupTheme = 'light' | 'dark'

export type MockupRoles = {
  background: string
  surface: string
  ink: string
  inkSoft: string
  accent: string
  accentText: string
  accentSoft: string
  accentSoftInk: string
  highlight: string
  line: string
}

export type MockupRoleEntry = {
  key: keyof MockupRoles
  label: string
  hex: string
}

export type MockupPlan = {
  roles: MockupRoles
  legend: MockupRoleEntry[]
}

function mixColors(from: string, to: string, amount: number): string {
  const a = hexToRgb(from)
  const b = hexToRgb(to)
  return rgbToHex({
    r: a.r + (b.r - a.r) * amount,
    g: a.g + (b.g - a.g) * amount,
    b: a.b + (b.b - a.b) * amount,
  })
}

function saturationOf(hex: string): number {
  return rgbToHsl(hexToRgb(hex)).s
}

function contrastOf(a: string, b: string): number {
  return contrastRatio(hexToRgb(a), hexToRgb(b))
}

function mostReadable(colors: string[], against: string, fallbackToBlackWhite = true): string {
  let best = colors[0]
  let bestRatio = -1
  for (const color of colors) {
    const ratio = contrastOf(color, against)
    if (ratio > bestRatio) {
      bestRatio = ratio
      best = color
    }
  }
  if (fallbackToBlackWhite && bestRatio < 4.5) {
    return bestTextColor(hexToRgb(against))
  }
  return best
}

export function buildMockupPlan(input: string[], theme: MockupTheme): MockupPlan | null {
  const colors: string[] = []
  for (const value of input) {
    const hex = normalizeHex(value)
    if (hex && !colors.includes(hex)) colors.push(hex)
  }
  if (colors.length === 0) return null

  const byLuminance = [...colors].sort(
    (a, b) => relativeLuminance(hexToRgb(a)) - relativeLuminance(hexToRgb(b)),
  )
  const background = theme === 'light' ? byLuminance[byLuminance.length - 1] : byLuminance[0]
  const ink = mostReadable(colors, background)
  const inkSoft = mixColors(background, ink, 0.72)

  const accentCandidates = colors.filter((color) => color !== background && color !== ink)
  const pool = accentCandidates.length > 0 ? accentCandidates : colors
  const accent =
    [...pool].sort(
      (a, b) =>
        saturationOf(b) * (contrastOf(b, background) >= 3 ? 1 : 0.35) -
        saturationOf(a) * (contrastOf(a, background) >= 3 ? 1 : 0.35),
    )[0] ?? ink
  const accentText = mostReadable(colors, accent)

  const highlightPool = pool.filter((color) => color !== accent)
  const highlightSource = highlightPool.length > 0 ? highlightPool : pool
  const highlight =
    [...highlightSource].sort((a, b) => saturationOf(b) - saturationOf(a))[0] ?? accent

  const accentSoft =
    theme === 'light'
      ? mixColors(background, accent, 0.16)
      : mixColors(background, accent, 0.3)
  const accentSoftInk =
    contrastOf(ink, accentSoft) >= 4.5 ? ink : bestTextColor(hexToRgb(accentSoft))

  const roles: MockupRoles = {
    background,
    surface: mixColors(background, ink, 0.06),
    ink,
    inkSoft,
    accent,
    accentText,
    accentSoft,
    accentSoftInk,
    highlight,
    line: mixColors(background, ink, 0.2),
  }

  const legend: MockupRoleEntry[] = [
    { key: 'background', label: 'Background', hex: roles.background },
    { key: 'ink', label: 'Ink', hex: roles.ink },
    { key: 'accent', label: 'Accent', hex: roles.accent },
    { key: 'accentText', label: 'On accent', hex: roles.accentText },
    { key: 'highlight', label: 'Highlight', hex: roles.highlight },
  ]

  return { roles, legend }
}
