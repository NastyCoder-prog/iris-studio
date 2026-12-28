import { normalizeHex } from './color'
import { isVisionType, type VisionType } from './colorblind'

export type ShareState = {
  colors: string[]
  mode: VisionType
  foreground: string
  background: string
  name?: string
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): string | null {
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/')
    const padding = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4))
    const binary = atob(padded + padding)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    return new TextDecoder().decode(bytes)
  } catch {
    return null
  }
}

export function encodeShareState(state: ShareState): string {
  const payload = {
    c: state.colors.map((color) => normalizeHex(color)).filter(Boolean),
    m: state.mode,
    f: normalizeHex(state.foreground) ?? '#141414',
    b: normalizeHex(state.background) ?? '#ffffff',
    ...(state.name?.trim() ? { n: state.name.trim().slice(0, 40) } : {}),
  }
  return toBase64Url(JSON.stringify(payload))
}

export function decodeShareState(encoded: string): ShareState | null {
  const json = fromBase64Url(encoded)
  if (!json) return null

  try {
    const payload = JSON.parse(json) as Record<string, unknown>
    if (!Array.isArray(payload.c) || payload.c.length < 1 || payload.c.length > 12) return null

    const colors: string[] = []
    for (const value of payload.c) {
      if (typeof value !== 'string') return null
      const hex = normalizeHex(value)
      if (!hex) return null
      colors.push(hex)
    }

    const mode = typeof payload.m === 'string' && isVisionType(payload.m) ? payload.m : 'normal'
    const foreground =
      typeof payload.f === 'string' ? normalizeHex(payload.f) ?? '#141414' : '#141414'
    const background =
      typeof payload.b === 'string' ? normalizeHex(payload.b) ?? '#ffffff' : '#ffffff'

    const name =
      typeof payload.n === 'string' && payload.n.trim()
        ? payload.n.trim().slice(0, 40)
        : undefined

    return { colors, mode, foreground, background, ...(name ? { name } : {}) }
  } catch {
    return null
  }
}

export function buildShareUrl(hash: string, location: { origin: string; pathname: string }): string {
  return `${location.origin}${location.pathname}#p=${hash}`
}

export function readShareHash(hash: string): ShareState | null {
  const match = hash.match(/(?:^#|&)p=([A-Za-z0-9_-]+)/)
  if (!match) return null
  return decodeShareState(match[1])
}
