import { hexToRgb, rgbToHsl, type HSL, type RGB } from './color'
import type { ContrastReport } from './contrast'
import type { PaletteColor } from './palette'

export type PaletteToken = {
  name: string
  hex: string
  rgb: RGB
  hsl: HSL
  population: number
}

export type PaletteDocument = {
  version: 1
  name: string
  colors: PaletteToken[]
  contrast?: {
    foreground: string
    background: string
    ratio: number
  }
}

function tokenName(index: number): string {
  return `iris-${index + 1}`
}

export function buildPaletteDocument(
  palette: PaletteColor[],
  options: { name?: string; contrast?: ContrastReport | null } = {},
): PaletteDocument {
  const document: PaletteDocument = {
    version: 1,
    name: options.name ?? 'IRIS palette',
    colors: palette.map((color, index) => {
      const hsl = rgbToHsl(color.rgb)
      return {
        name: tokenName(index),
        hex: color.hex,
        rgb: color.rgb,
        hsl: { h: Math.round(hsl.h), s: Math.round(hsl.s), l: Math.round(hsl.l) },
        population: Number(color.population.toFixed(4)),
      }
    }),
  }

  if (options.contrast) {
    document.contrast = {
      foreground: options.contrast.foreground,
      background: options.contrast.background,
      ratio: Number(options.contrast.ratio.toFixed(2)),
    }
  }

  return document
}

export function toJson(document: PaletteDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`
}

export function toCss(palette: PaletteColor[]): string {
  const lines = palette.map((color, index) => `  --${tokenName(index)}: ${color.hex};`)
  return `:root {\n${lines.join('\n')}\n}\n`
}

export function toTailwind(palette: PaletteColor[]): string {
  const lines = palette.map((color, index) => `  --color-${tokenName(index)}: ${color.hex};`)
  return `@theme {\n${lines.join('\n')}\n}\n`
}

export function toSwatchList(palette: PaletteColor[]): string {
  return palette
    .map((color) => `${color.hex}  ${Math.round(color.population * 100)}%`)
    .join('\n')
}

export function downloadText(filename: string, text: string, mime = 'text/plain'): void {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function colorInputValue(hex: string): string {
  const rgb = hexToRgb(hex)
  return `#${[rgb.r, rgb.g, rgb.b].map((c) => c.toString(16).padStart(2, '0')).join('')}`
}
