import { LOG_MAX_BYTES } from '@shared/constants'
import type { Logger as ElectronLogger, NodeLogger } from 'electron-log'
import { redact } from './redact'

export type Logger = Pick<ElectronLogger, 'error' | 'warn' | 'info' | 'debug'>

interface LoggerOptions {
  file: string
  debug: boolean
  maxSize?: number
}

/**
 * Redaction is a hook on the instance, so every line passes through it. The old file is
 * kept next to the current one, so logs take at most about twice `maxSize`.
 */
export function configureLogger<T extends NodeLogger>(
  log: T,
  { file, debug, maxSize = LOG_MAX_BYTES }: LoggerOptions,
): T {
  const level = debug ? 'debug' : 'info'
  log.hooks.push((message) => ({ ...message, data: message.data.map((item) => redact(item)) }))
  log.transports.file.resolvePathFn = () => file
  log.transports.file.maxSize = maxSize
  log.transports.file.level = level
  log.transports.console.level = level
  if (log.transports.ipc) log.transports.ipc.level = false
  return log
}
