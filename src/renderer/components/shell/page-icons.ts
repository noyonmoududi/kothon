import { HouseIcon, LibraryIcon, SettingsIcon, type LucideIcon } from 'lucide-react'
import type { PageId } from '@shared/pages'

export const PAGE_ICONS: Record<PageId, LucideIcon> = {
  home: HouseIcon,
  library: LibraryIcon,
  settings: SettingsIcon,
}
