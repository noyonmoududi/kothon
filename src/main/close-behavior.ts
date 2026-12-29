/** What the close button does. A real quit always lets the window close. */
export function handleWindowClose(
  event: { preventDefault: () => void },
  { closeToTray, quitting }: { closeToTray: boolean; quitting: boolean },
  actions: { hide: () => void; quit: () => void },
): void {
  if (quitting) return
  if (!closeToTray) return actions.quit()
  event.preventDefault()
  actions.hide()
}
