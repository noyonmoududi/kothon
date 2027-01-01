import { toast } from 'sonner'
import { Skeleton } from '@/components/ui/skeleton'
import * as Tabs from '@/components/ui/tabs'
import type { SettingsState } from '@/lib/hooks/use-settings'
import type { SettingsPatch } from '@shared/schemas'
import { ApiKeySettings } from './ApiKeySettings'
import { AudioSettings } from './AudioSettings'
import { DictationSettings } from './DictationSettings'
import { GeneralSettings } from './GeneralSettings'
import { LanguageSettings } from './LanguageSettings'
import { ModelsSettings } from './ModelsSettings'
import { PrivacySettings } from './PrivacySettings'
import { QuickPromptsSettings } from './QuickPromptsSettings'

const TEXT = {
  loadFailed: 'Settings could not be loaded. Restart Kothon to try again.',
  saveFailed: 'The setting could not be saved. Try again.',
}

const SECTIONS = ['General', 'Voice', 'AI', 'Quick prompts', 'Privacy'] as const

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="space-y-1">
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      {children}
    </section>
  )
}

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
    if (name === 'Privacy') return <PrivacySettings {...section} onCleared={() => void reload()} />
    if (name === 'Quick prompts') return <QuickPromptsSettings {...section} />
    if (name === 'AI') {
      return (
        <div className="space-y-8">
          <Group title="API key">
            <ApiKeySettings />
          </Group>
          <Group title="Models">
            <ModelsSettings settings={section.settings} save={save} />
          </Group>
        </div>
      )
    }
    return (
      <div className="space-y-8">
        <Group title="Dictation">
          <DictationSettings {...section} saveHotkey={saveHotkey} saveModeHotkey={saveModeHotkey} />
        </Group>
        <Group title="Language">
          <LanguageSettings {...section} />
        </Group>
        <Group title="Microphone">
          <AudioSettings {...section} />
        </Group>
      </div>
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
