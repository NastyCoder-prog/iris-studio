import { normalizeHex } from './color'

const STORAGE_KEY = 'iris:saved-palettes:v1'
export const MAX_SAVED_PALETTES = 12
export const MAX_SAVED_NAME_LENGTH = 40

export type SavedPalette = {
  id: string
  name: string
  colors: string[]
  createdAt: number
}

type StorageLike = {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function loadSavedPalettes(storage?: StorageLike): SavedPalette[] {
  const store = storage ?? defaultStorage()
  if (!store) return []
  try {
    const raw = store.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const result: SavedPalette[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const entry = item as Record<string, unknown>
      if (typeof entry.id !== 'string' || !entry.id) continue
      if (!Array.isArray(entry.colors)) continue
      const colors: string[] = []
      for (const value of entry.colors) {
        const hex = typeof value === 'string' ? normalizeHex(value) : null
        if (hex && !colors.includes(hex)) colors.push(hex)
      }
      if (colors.length === 0) continue
      const name =
        typeof entry.name === 'string' && entry.name.trim()
          ? entry.name.trim().slice(0, MAX_SAVED_NAME_LENGTH)
          : 'Saved palette'
      const createdAt = typeof entry.createdAt === 'number' && Number.isFinite(entry.createdAt)
        ? entry.createdAt
        : 0
      result.push({ id: entry.id, name, colors: colors.slice(0, 8), createdAt })
      if (result.length >= MAX_SAVED_PALETTES) break
    }
    return result
  } catch {
    return []
  }
}

export function persistSavedPalettes(list: SavedPalette[], storage?: StorageLike): void {
  const store = storage ?? defaultStorage()
  if (!store) return
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_SAVED_PALETTES)))
  } catch {
    // storage may be unavailable or full (private mode); saving is best-effort
  }
}

export function addSavedPalette(
  list: SavedPalette[],
  input: { name: string; colors: string[] },
  now = Date.now(),
): SavedPalette[] {
  const colors: string[] = []
  for (const value of input.colors) {
    const hex = normalizeHex(value)
    if (hex && !colors.includes(hex)) colors.push(hex)
  }
  if (colors.length === 0) return list
  const name = input.name.trim().slice(0, MAX_SAVED_NAME_LENGTH) || 'Saved palette'
  const signature = colors.join(',')
  const rest = list.filter((item) => item.colors.join(',') !== signature)
  return [{ id: makeId(), name, colors, createdAt: now }, ...rest].slice(0, MAX_SAVED_PALETTES)
}

export function removeSavedPalette(list: SavedPalette[], id: string): SavedPalette[] {
  return list.filter((item) => item.id !== id)
}
