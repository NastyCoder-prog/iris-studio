import { describe, expect, it } from 'vitest'
import { parsePaletteImport } from './import'

describe('palette import', () => {
  it('reads an IRIS palette document', () => {
    const result = parsePaletteImport(
      JSON.stringify({
        version: 1,
        name: 'Summer',
        colors: [
          { name: 'iris-1', hex: '#ff5b3a' },
          { name: 'iris-2', hex: '#283E8E' },
        ],
      }),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.name).toBe('Summer')
    expect(result.palette.map((color) => color.hex)).toEqual(['#ff5b3a', '#283e8e'])
    expect(result.palette[0].population).toBe(0)
  })

  it('accepts a plain array of hex strings', () => {
    const result = parsePaletteImport('["#fff", "#000"]')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.palette.map((color) => color.hex)).toEqual(['#ffffff', '#000000'])
  })

  it('deduplicates and caps at eight colors', () => {
    const colors = ['#111111', '#111111', '#222222', '#333333', '#444444', '#555555', '#666666', '#777777', '#888888', '#999999']
    const result = parsePaletteImport(JSON.stringify({ colors }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.palette).toHaveLength(8)
    expect(result.palette[0].hex).toBe('#111111')
    expect(result.palette[7].hex).toBe('#888888')
  })

  it('reports clear errors for bad input', () => {
    expect(parsePaletteImport('not json')).toEqual({
      ok: false,
      error: 'That file is not valid JSON.',
    })
    expect(parsePaletteImport('{"colors": []}')).toEqual({
      ok: false,
      error: 'No usable hex colors were found in that file.',
    })
    expect(parsePaletteImport('{"foo": 1}').ok).toBe(false)
    expect(parsePaletteImport('[{"hex": "nope"}]').ok).toBe(false)
  })
})
