import type { KothonApi } from '@shared/ipc'

declare global {
  interface Window {
    kothon: KothonApi
  }
}
