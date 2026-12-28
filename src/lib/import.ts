import { normalizeHex } from './color'
import { MAX_PALETTE_COLORS, paletteFromHexes, type PaletteColor } from './palette'

export type ImportResult =
  | { ok: true; palette: PaletteColor[]; name: string | null }
  | { ok: false; error: string }

function extractHex(entry: unknown): string | null {
  if (typeof entry === 'string') return normalizeHex(entry)
  if (entry && typeof entry === 'object' && 'hex' in entry) {
    const value = (entry as { hex?: unknown }).hex
    return typeof value === 'string' ? normalizeHex(value) : null
  }
  return null
}

export function parsePaletteImport(text: string): ImportResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' }
  }

  let entries: unknown[] | null = null
  let name: string | null = null

  if (Array.isArray(parsed)) {
    entries = parsed
  } else if (parsed && typeof parsed === 'object' && 'colors' in parsed) {
    const candidate = parsed as { colors?: unknown; name?: unknown }
    if (Array.isArray(candidate.colors)) {
      entries = candidate.colors
      if (typeof candidate.name === 'string' && candidate.name.trim()) {
        name = candidate.name.trim()
      }
    }
  }

  if (!entries) {
    return {
      ok: false,
      error: 'Expected an IRIS palette JSON document with a "colors" array.',
    }
  }

  const hexes: string[] = []
  for (const entry of entries) {
    const hex = extractHex(entry)
    if (hex) hexes.push(hex)
  }

  const palette = paletteFromHexes(hexes).slice(0, MAX_PALETTE_COLORS)
  if (palette.length === 0) {
    return { ok: false, error: 'No usable hex colors were found in that file.' }
  }

  return { ok: true, palette, name }
}
