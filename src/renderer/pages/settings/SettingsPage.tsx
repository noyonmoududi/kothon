import { SettingsIcon } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/shell/EmptyState'
import { Skeleton } from '@/components/ui/skeleton'
import * as Tabs from '@/components/ui/tabs'
import type { SettingsState } from '@/lib/hooks/use-settings'
import type { SettingsPatch } from '@shared/schemas'
import { AudioSettings } from './AudioSettings'
import { DictationSettings } from './DictationSettings'
import { GeneralSettings } from './GeneralSettings'
import { LanguageSettings } from './LanguageSettings'
import { ModelsSettings } from './ModelsSettings'
import { PrivacySettings } from './PrivacySettings'
import { ProvidersSettings } from './ProvidersSettings'

const TEXT = {
  emptyTitle: 'Nothing to set up yet',
  emptyDescription: 'These settings arrive together with the features that use them.',
  loadFailed: 'Settings could not be loaded. Restart Kothon to try again.',
  saveFailed: 'The setting could not be saved. Try again.',
}

const SECTIONS = [
  'General',
  'Providers and keys',
  'Models',
  'Audio',
  'Language',
  'Dictation',
  'Privacy',
  'Usage',
] as const

export function SettingsPage({ settings, failed, reload, save, saveHotkey }: SettingsState) {
  if (failed) {
    return (
      <p role="alert" className="text-destructive">
        {TEXT.loadFailed}
      </p>
    )
  }
  if (!settings) return <Skeleton className="h-9 w-64" />

  const onChange = async (patch: SettingsPatch) => {
    if (!(await save(patch))) toast.error(TEXT.saveFailed)
  }
  const props = { settings, onChange: (patch: SettingsPatch) => void onChange(patch) }

  function content(section: (typeof SECTIONS)[number]) {
    if (section === 'General') return <GeneralSettings {...props} />
    if (section === 'Providers and keys') return <ProvidersSettings />
    if (section === 'Audio') return <AudioSettings {...props} />
    if (section === 'Privacy') return <PrivacySettings {...props} onCleared={() => void reload()} />
    if (section === 'Models') return <ModelsSettings {...props} />
    if (section === 'Language') return <LanguageSettings {...props} />
    if (section === 'Dictation') return <DictationSettings {...props} saveHotkey={saveHotkey} />
    return (
      <EmptyState icon={SettingsIcon} title={TEXT.emptyTitle} description={TEXT.emptyDescription} />
    )
  }

  return (
    <Tabs.Tabs defaultValue={SECTIONS[0]}>
      <Tabs.TabsList>
        {SECTIONS.map((section) => (
          <Tabs.TabsTrigger key={section} value={section}>
            {section}
          </Tabs.TabsTrigger>
        ))}
      </Tabs.TabsList>
      {SECTIONS.map((section) => (
        <Tabs.TabsContent key={section} value={section}>
          {content(section)}
        </Tabs.TabsContent>
      ))}
    </Tabs.Tabs>
  )
}
