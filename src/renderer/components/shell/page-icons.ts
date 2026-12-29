import {
  CalendarIcon,
  CodeIcon,
  HouseIcon,
  LibraryIcon,
  MessagesSquareIcon,
  MicIcon,
  SettingsIcon,
  TerminalIcon,
  type LucideIcon,
} from 'lucide-react'
import type { PageId } from '@shared/pages'

export const PAGE_ICONS: Record<PageId, LucideIcon> = {
  home: HouseIcon,
  dictate: MicIcon,
  converse: MessagesSquareIcon,
  commands: TerminalIcon,
  library: LibraryIcon,
  meetings: CalendarIcon,
  developer: CodeIcon,
  settings: SettingsIcon,
}
