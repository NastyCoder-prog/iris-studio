import { describe, expect, it } from 'vitest'
import { createHistory, MAX_HISTORY, pushHistory, redoHistory, undoHistory } from './history'

describe('palette history', () => {
  it('undoes and redoes across a chain of pushes', () => {
    let history = createHistory('a')
    history = pushHistory(history, 'b')
    history = pushHistory(history, 'c')
    expect(history.present).toBe('c')

    history = undoHistory(history)
    expect(history.present).toBe('b')
    history = undoHistory(history)
    expect(history.present).toBe('a')
    expect(undoHistory(history)).toBe(history)

    history = redoHistory(history)
    expect(history.present).toBe('b')
    history = redoHistory(history)
    expect(history.present).toBe('c')
    expect(redoHistory(history)).toBe(history)
  })

  it('drops the redo stack after a new change', () => {
    let history = createHistory('a')
    history = pushHistory(history, 'b')
    history = undoHistory(history)
    history = pushHistory(history, 'c')
    expect(history.present).toBe('c')
    expect(history.future).toEqual([])
    expect(redoHistory(history)).toBe(history)
  })

  it('ignores no-op pushes using the equality check', () => {
    const history = createHistory({ colors: ['#111111'] })
    const same = pushHistory(history, { colors: ['#111111'] }, (a, b) => a.colors.join() === b.colors.join())
    expect(same).toBe(history)
  })

  it('caps the number of undo steps', () => {
    let history = createHistory(0)
    for (let value = 1; value <= MAX_HISTORY + 10; value += 1) {
      history = pushHistory(history, value)
    }
    expect(history.past).toHaveLength(MAX_HISTORY)
    expect(history.past[0]).toBe(10)
  })
})
