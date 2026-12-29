import { describe, expect, it } from 'vitest'
import { visibleBounds } from '../../src/main/window-bounds'

const screen = { x: 0, y: 0, width: 1920, height: 1040 }
const bounds = { x: 100, y: 80, width: 900, height: 600 }

describe('visibleBounds', () => {
  it('keeps a position that is on a screen', () => {
    expect(visibleBounds(bounds, [screen])).toEqual(bounds)
  })

  it.each([
    ['nothing saved', null],
    ['a screen that is gone', { ...bounds, x: 4000 }],
    ['only a sliver visible', { ...bounds, x: 1900 }],
  ])('falls back for %s', (_name, saved) => {
    expect(visibleBounds(saved, [screen])).toBeNull()
  })
})
