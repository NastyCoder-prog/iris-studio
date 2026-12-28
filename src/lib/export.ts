import { bestTextColor, hexToRgb, rgbToHsl, type HSL, type RGB } from './color'
import type { ContrastReport } from './contrast'
import type { PaletteColor } from './palette'
import { buildRamp } from './ramp'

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

export function toRampsCss(palette: PaletteColor[]): string {
  const blocks = palette.map((color, index) => {
    const lines = buildRamp(color.hex).map(
      (item) => `  --${tokenName(index)}-${item.step}: ${item.hex};`,
    )
    return lines.join('\n')
  })
  return `:root {\n${blocks.join('\n\n')}\n}\n`
}

export function toDesignTokens(palette: PaletteColor[], name?: string): string {
  const base: Record<string, unknown> = {}
  const ramps: Record<string, unknown> = {}

  palette.forEach((color, index) => {
    const { r, g, b } = color.rgb
    base[tokenName(index)] = {
      $value: color.hex,
      $description: `swatch ${index + 1} · ${Math.round(color.population * 100)}% of image · rgb(${r}, ${g}, ${b})`,
    }
    const steps: Record<string, unknown> = {}
    for (const item of buildRamp(color.hex)) {
      steps[String(item.step)] = { $value: item.hex }
    }
    ramps[tokenName(index)] = steps
  })

  const title = name?.trim().slice(0, 40)
  const document = {
    $schema: 'https://design-tokens.org/schema.json',
    ...(title ? { $description: title } : {}),
    color: {
      $type: 'color',
      ...base,
      ramps,
    },
  }
  return `${JSON.stringify(document, null, 2)}\n`
}

export function toTailwind(palette: PaletteColor[]): string {
  const lines = palette.map((color, index) => `  --color-${tokenName(index)}: ${color.hex};`)
  return `@theme {\n${lines.join('\n')}\n}\n`
}

export function toScss(palette: PaletteColor[]): string {
  const lines = palette.map((color, index) => `$iris-${index + 1}: ${color.hex};`)
  return `${lines.join('\n')}\n`
}

function hexChannel(value: number): string {
  return value.toString(16).padStart(2, '0').toUpperCase()
}

export function toAndroidXml(palette: PaletteColor[]): string {
  const lines = palette.map((color, index) => {
    const { r, g, b } = color.rgb
    return `    <color name="iris_${index + 1}">#FF${hexChannel(r)}${hexChannel(g)}${hexChannel(b)}</color>`
  })
  return `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${lines.join('\n')}\n</resources>\n`
}

export function toSwift(palette: PaletteColor[]): string {
  const lines = palette.map((color, index) => {
    const { r, g, b } = color.rgb
    const channel = (value: number) => (value / 255).toFixed(3)
    return `    /// ${color.hex}\n    static let iris${index + 1} = UIColor(red: ${channel(r)}, green: ${channel(g)}, blue: ${channel(b)}, alpha: 1.0)`
  })
  return `import UIKit\n\nextension UIColor {\n${lines.join('\n')}\n}\n`
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function toSvgCard(palette: PaletteColor[], title = 'IRIS palette'): string {
  const width = 900
  const pad = 44
  const gap = 14
  const cols = palette.length <= 4 ? Math.max(1, palette.length) : 4
  const rows = Math.max(1, Math.ceil(palette.length / cols))
  const cardWidth = (width - pad * 2 - gap * (cols - 1)) / cols
  const cardHeight = 150
  const headerBottom = pad + 92
  const height = headerBottom + rows * cardHeight + (rows - 1) * gap + 58
  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">`,
    `  <rect width="${width}" height="${height}" fill="#f4f1e8"/>`,
    `  <circle cx="${pad + 7}" cy="${pad + 4}" r="6" fill="#2f36e0"/>`,
    `  <text x="${pad + 20}" y="${pad + 9}" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="11" font-weight="600" letter-spacing="2" fill="#14130f" opacity="0.7">COLOR &amp; ACCESSIBILITY STUDIO</text>`,
    `  <text x="${pad}" y="${pad + 58}" font-family="Georgia, 'Times New Roman', serif" font-size="38" font-weight="600" letter-spacing="-1.2" fill="#14130f">${escapeXml(title)}</text>`,
    `  <text x="${pad}" y="${pad + 82}" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="11" fill="#14130f" opacity="0.65">${palette.length} colors · generated with IRIS · iris-studio</text>`,
  )

  palette.forEach((color, index) => {
    const col = index % cols
    const row = Math.floor(index / cols)
    const x = pad + col * (cardWidth + gap)
    const y = headerBottom + row * (cardHeight + gap)
    const ink = bestTextColor(color.rgb)
    const hex = color.hex
    const pop = color.population > 0 ? `${Math.round(color.population * 100)}%` : ''
    parts.push(
      `  <g>`,
      `    <rect x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="14" fill="${hex}" stroke="#14130f" stroke-width="1.5"/>`,
      `    <text x="${x + 14}" y="${y + 24}" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="11" font-weight="600" fill="${ink}" opacity="0.75">${String(index + 1).padStart(2, '0')}</text>`,
    )
    if (pop) {
      parts.push(
        `    <text x="${x + cardWidth - 14}" y="${y + 24}" text-anchor="end" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="11" font-weight="600" fill="${ink}" opacity="0.75">${pop}</text>`,
      )
    }
    parts.push(
      `    <text x="${x + 14}" y="${y + cardHeight - 16}" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="16" font-weight="600" fill="${ink}">${hex}</text>`,
      `  </g>`,
    )
  })

  parts.push(
    `  <text x="${pad}" y="${height - 24}" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="10" fill="#14130f" opacity="0.6">${escapeXml(title)} · iris-studio</text>`,
    `</svg>`,
  )
  return `${parts.join('\n')}\n`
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
