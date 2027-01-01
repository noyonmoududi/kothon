import { AppSidebar } from '@/components/shell/AppSidebar'
import { CommandPalette } from '@/components/shell/CommandPalette'
import { ErrorBoundary } from '@/components/shell/ErrorBoundary'
import { Separator } from '@/components/ui/separator'
import * as Sidebar from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useSettings } from '@/lib/hooks/use-settings'
import { pageFromHash } from '@/lib/route'
import { HomePage } from '@/pages/home/HomePage'
import { LibraryPage } from '@/pages/library/LibraryPage'
import { SettingsPage } from '@/pages/settings/SettingsPage'
import type { ModeId } from '@shared/modes'
import { toast } from 'sonner'

const TEXT = { modeFailed: 'The mode could not be changed. Try again.' }

export function Shell({ hash }: { hash: string }) {
  const page = pageFromHash(hash)
  const settings = useSettings()

  async function changeMode(mode: ModeId): Promise<void> {
    if (!(await settings.save({ mode }))) toast.error(TEXT.modeFailed)
  }
  const switcher = settings.settings && {
    mode: settings.settings.mode,
    onModeChange: (mode: ModeId) => void changeMode(mode),
  }

  return (
    <TooltipProvider>
      <Sidebar.SidebarProvider>
        <AppSidebar current={page.id} switcher={switcher} />
        <Sidebar.SidebarInset>
          <header className="flex h-14 items-center gap-3 border-b px-4">
            <Sidebar.SidebarTrigger />
            <Separator orientation="vertical" className="h-4! self-center!" />
            <h1 className="text-base font-semibold">{page.title}</h1>
          </header>
          <div className="p-6">
            {/* Keyed by page, so leaving a broken page clears its error. */}
            <ErrorBoundary key={page.id}>
              {page.id === 'home' ? (
                <HomePage switcher={switcher} hotkey={settings.settings?.hotkey} />
              ) : page.id === 'library' ? (
                <LibraryPage />
              ) : (
                <SettingsPage {...settings} />
              )}
            </ErrorBoundary>
          </div>
        </Sidebar.SidebarInset>
      </Sidebar.SidebarProvider>
      <CommandPalette />
      <Toaster />
    </TooltipProvider>
  )
}
