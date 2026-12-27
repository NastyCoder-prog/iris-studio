import { contrastRatio, hexToRgb, normalizeHex } from './color'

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
