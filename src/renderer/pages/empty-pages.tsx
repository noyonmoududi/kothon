import { EmptyState } from '@/components/shell/EmptyState'
import { PAGE_ICONS } from '@/components/shell/page-icons'
import type { PageId } from '@shared/pages'

type EmptyPageId = Exclude<PageId, 'home' | 'settings'>

const TEXT: Record<EmptyPageId, { title: string; description: string }> = {
  dictate: { title: 'No dictations yet', description: 'Text you dictate will show up here.' },
  converse: {
    title: 'No conversations yet',
    description: 'Voice conversations will show up here.',
  },
  commands: { title: 'No commands yet', description: 'Your voice commands will show up here.' },
  library: {
    title: 'Your library is empty',
    description: 'History, notes, reminders and memory will show up here.',
  },
  meetings: {
    title: 'No meetings yet',
    description: 'Transcripts and summaries will show up here.',
  },
  developer: { title: 'No projects yet', description: 'Developer tools will show up here.' },
}

export function EmptyPage({ page }: { page: EmptyPageId }) {
  return <EmptyState icon={PAGE_ICONS[page]} {...TEXT[page]} />
}
