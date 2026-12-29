import { SettingsIcon } from 'lucide-react'
import { EmptyState } from '@/components/shell/EmptyState'
import * as Tabs from '@/components/ui/tabs'
import { GeneralSettings } from './GeneralSettings'

const TEXT = {
  general: 'General',
  emptyTitle: 'Nothing to set up yet',
  emptyDescription: 'These settings arrive together with the features that use them.',
}

const LATER_SECTIONS = [
  'Providers and keys',
  'Models',
  'Audio',
  'Language',
  'Privacy',
  'Usage',
] as const

export function SettingsPage() {
  return (
    <Tabs.Tabs defaultValue={TEXT.general}>
      <Tabs.TabsList>
        {[TEXT.general, ...LATER_SECTIONS].map((section) => (
          <Tabs.TabsTrigger key={section} value={section}>
            {section}
          </Tabs.TabsTrigger>
        ))}
      </Tabs.TabsList>
      <Tabs.TabsContent value={TEXT.general}>
        <GeneralSettings />
      </Tabs.TabsContent>
      {LATER_SECTIONS.map((section) => (
        <Tabs.TabsContent key={section} value={section}>
          <EmptyState
            icon={SettingsIcon}
            title={TEXT.emptyTitle}
            description={TEXT.emptyDescription}
          />
        </Tabs.TabsContent>
      ))}
    </Tabs.Tabs>
  )
}
