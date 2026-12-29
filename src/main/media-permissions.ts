import type { Session, WebContents } from 'electron'

/**
 * Electron grants every permission unless told otherwise. The overlay may use the
 * microphone. Everything else, for every window, is refused.
 */
export function allowOnlyMicrophone(
  session: Pick<Session, 'setPermissionRequestHandler' | 'setPermissionCheckHandler'>,
  isOverlay: (contents: WebContents | null) => boolean,
): void {
  session.setPermissionRequestHandler((contents, permission, callback, details) => {
    const types = (details as { mediaTypes?: string[] }).mediaTypes ?? []
    const audioOnly = types.length > 0 && types.every((type) => type === 'audio')
    callback(permission === 'media' && audioOnly && isOverlay(contents))
  })
  session.setPermissionCheckHandler(
    (contents, permission, _origin, details) =>
      permission === 'media' && details.mediaType === 'audio' && isOverlay(contents),
  )
}
