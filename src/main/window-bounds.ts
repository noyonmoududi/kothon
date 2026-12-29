import type { WindowBounds } from '@shared/schemas'

const MIN_VISIBLE = 100

/**
 * The saved position, or null when too little of it is on any screen (a monitor was
 * unplugged, say), so the window opens with the default placement instead.
 */
export function visibleBounds(
  saved: WindowBounds | null,
  workAreas: WindowBounds[],
): WindowBounds | null {
  if (!saved) return null
  const onScreen = workAreas.some((area) => {
    const width = Math.min(saved.x + saved.width, area.x + area.width) - Math.max(saved.x, area.x)
    const height =
      Math.min(saved.y + saved.height, area.y + area.height) - Math.max(saved.y, area.y)
    return width >= MIN_VISIBLE && height >= MIN_VISIBLE
  })
  return onScreen ? saved : null
}
