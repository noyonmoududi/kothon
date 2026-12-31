import type { Session, WebContents } from 'electron'

/**
 * Electron grants every permission unless told otherwise. The windows that record may
 * use the microphone. Everything else, for every window, is refused.
 */
export function allowOnlyMicrophone(
  session: Pick<Session, 'setPermissionRequestHandler' | 'setPermissionCheckHandler'>,
  mayRecord: (contents: WebContents | null) => boolean,
): void {
  session.setPermissionRequestHandler((contents, permission, callback, details) => {
    const types = (details as { mediaTypes?: string[] }).mediaTypes ?? []
    const audioOnly = types.length > 0 && types.every((type) => type === 'audio')
    callback(permission === 'media' && audioOnly && mayRecord(contents))
  })
  session.setPermissionCheckHandler(
    (contents, permission, _origin, details) =>
      permission === 'media' && details.mediaType === 'audio' && mayRecord(contents),
  )
}
