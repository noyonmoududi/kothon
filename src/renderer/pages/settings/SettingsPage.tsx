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

export function SettingsPage(props: SettingsState) {
  const { settings, failed, reload, save, saveHotkey, saveModeHotkey } = props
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
  const section = { settings, onChange: (patch: SettingsPatch) => void onChange(patch) }

  function content(name: (typeof SECTIONS)[number]) {
    if (name === 'General') return <GeneralSettings {...section} />
    if (name === 'Providers and keys') return <ProvidersSettings />
    if (name === 'Audio') return <AudioSettings {...section} />
    if (name === 'Privacy') return <PrivacySettings {...section} onCleared={() => void reload()} />
    if (name === 'Models') return <ModelsSettings {...section} />
    if (name === 'Language') return <LanguageSettings {...section} />
    if (name === 'Dictation')
      return (
        <DictationSettings {...section} saveHotkey={saveHotkey} saveModeHotkey={saveModeHotkey} />
      )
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
