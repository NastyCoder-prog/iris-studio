import { describe, expect, it } from 'vitest'
import {
  buildShareUrl,
  decodeShareState,
  encodeShareState,
  readShareHash,
} from './share'
import type { ShareState } from './share'

const state: ShareState = {
  colors: ['#14130f', '#2f36e0', '#ff5b3a', '#f4f1e8'],
  mode: 'deuteranopia',
  foreground: '#14130f',
  background: '#f4f1e8',
}

describe('share links', () => {
  it('round-trips palette state through base64url', () => {
    const encoded = encodeShareState(state)
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(decodeShareState(encoded)).toEqual(state)
  })

  it('round-trips an optional palette name and caps its length', () => {
    const encoded = encodeShareState({ ...state, name: '  Brand colors  ' })
    expect(decodeShareState(encoded)?.name).toBe('Brand colors')
    const long = encodeShareState({ ...state, name: 'x'.repeat(100) })
    expect(decodeShareState(long)?.name).toBe('x'.repeat(40))
    expect(decodeShareState(encodeShareState({ ...state, name: '   ' }))?.name).toBeUndefined()
  })

  it('normalizes colors when encoding', () => {
    const decoded = decodeShareState(
      encodeShareState({ ...state, colors: ['ABC', '#2F36E0'] }),
    )
    expect(decoded?.colors).toEqual(['#aabbcc', '#2f36e0'])
  })

  it('rejects malformed payloads', () => {
    expect(decodeShareState('')).toBeNull()
    expect(decodeShareState('!!!not-base64!!!')).toBeNull()
    expect(decodeShareState('bm90IGpzb24')).toBeNull()
    expect(decodeShareState(encodeShareState({ ...state, colors: [] }))).toBeNull()
    expect(decodeShareState('eyJjIjpbIiN6enp6enoiXX0')).toBeNull()
  })

  it('reads the palette from a URL hash', () => {
    const encoded = encodeShareState(state)
    expect(readShareHash(`#p=${encoded}`)).toEqual(state)
    expect(readShareHash('#top')).toBeNull()
    expect(readShareHash(`#foo=1&p=${encoded}`)).toEqual(state)
  })

  it('builds share URLs', () => {
    expect(
      buildShareUrl('abc', { origin: 'https://iris.example', pathname: '/' }),
    ).toBe('https://iris.example/#p=abc')
    expect(
      buildShareUrl('abc', { origin: 'https://iris.example', pathname: '/app/' }),
    ).toBe('https://iris.example/app/#p=abc')
  })
})
