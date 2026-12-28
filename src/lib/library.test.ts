import { describe, expect, it } from 'vitest'
import {
  addSavedPalette,
  loadSavedPalettes,
  MAX_SAVED_PALETTES,
  persistSavedPalettes,
  removeSavedPalette,
} from './library'

function memoryStorage() {
  let value: string | null = null
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next
    },
    raw: () => value,
  }
}

describe('saved palettes library', () => {
  it('round-trips through storage', () => {
    const storage = memoryStorage()
    const list = addSavedPalette([], { name: ' Brand ', colors: ['#FFF', '#283E8E', '#283e8e'] }, 123)
    expect(list).toHaveLength(1)
    expect(list[0].name).toBe('Brand')
    expect(list[0].colors).toEqual(['#ffffff', '#283e8e'])
    persistSavedPalettes(list, storage)
    expect(loadSavedPalettes(storage)).toEqual(list)
  })

  it('prepends new palettes and replaces identical color sets', () => {
    let list = addSavedPalette([], { name: 'One', colors: ['#111111', '#222222'] }, 1)
    list = addSavedPalette(list, { name: 'Two', colors: ['#333333', '#444444'] }, 2)
    expect(list.map((item) => item.name)).toEqual(['Two', 'One'])
    list = addSavedPalette(list, { name: 'One again', colors: ['#111111', '#222222'] }, 3)
    expect(list).toHaveLength(2)
    expect(list.map((item) => item.name)).toEqual(['One again', 'Two'])
  })

  it('caps the library size', () => {
    let list: ReturnType<typeof loadSavedPalettes> = []
    for (let index = 0; index < MAX_SAVED_PALETTES + 4; index++) {
      list = addSavedPalette(list, {
        name: `Set ${index}`,
        colors: [`#${index.toString(16).padStart(2, '0')}0000`],
      }, index)
    }
    expect(list).toHaveLength(MAX_SAVED_PALETTES)
    expect(list[0].name).toBe(`Set ${MAX_SAVED_PALETTES + 3}`)
  })

  it('ignores invalid stored data and invalid additions', () => {
    const storage = memoryStorage()
    storage.setItem('k', 'not json')
    expect(loadSavedPalettes(storage)).toEqual([])
    storage.setItem('k', JSON.stringify([{ id: 'a', name: 'Bad', colors: ['nope'] }, { id: 'b', name: 'Ok', colors: ['#abc'] }]))
    expect(loadSavedPalettes(storage)).toEqual([
      { id: 'b', name: 'Ok', colors: ['#aabbcc'], createdAt: 0 },
    ])
    expect(addSavedPalette([], { name: 'None', colors: [] })).toEqual([])
  })

  it('removes by id', () => {
    const list = addSavedPalette([], { name: 'Keep', colors: ['#000000'] })
    expect(removeSavedPalette(list, 'missing')).toEqual(list)
    expect(removeSavedPalette(list, list[0].id)).toEqual([])
  })
})
