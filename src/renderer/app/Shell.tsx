import { AppSidebar } from '@/components/shell/AppSidebar'
import { CommandPalette } from '@/components/shell/CommandPalette'
import { ErrorBoundary } from '@/components/shell/ErrorBoundary'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import * as Sidebar from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useSettings } from '@/lib/hooks/use-settings'
import { pageFromHash } from '@/lib/route'
import { EmptyPage } from '@/pages/empty-pages'
import { HomePage } from '@/pages/home/HomePage'
import { LibraryPage } from '@/pages/library/LibraryPage'
import { SettingsPage } from '@/pages/settings/SettingsPage'
import { hotkeyLabel } from '@shared/hotkey'

const TEXT = { mode: 'No mode' }

export function Shell({ hash }: { hash: string }) {
  const page = pageFromHash(hash)
  const settings = useSettings()

  return (
    <TooltipProvider>
      <Sidebar.SidebarProvider>
        <AppSidebar current={page.id} />
        <Sidebar.SidebarInset>
          <header className="flex h-14 items-center gap-3 border-b px-4">
            <Sidebar.SidebarTrigger />
            <Separator orientation="vertical" className="h-4! self-center!" />
            <h1 className="text-base font-semibold">{page.title}</h1>
            <div className="ml-auto flex items-center gap-2">
              <Badge variant="secondary">{TEXT.mode}</Badge>
              {settings.settings && (
                <Button variant="outline" size="sm" disabled>
                  {hotkeyLabel(settings.settings.hotkey)}
                </Button>
              )}
            </div>
          </header>
          <div className="p-6">
            {/* Keyed by page, so leaving a broken page clears its error. */}
            <ErrorBoundary key={page.id}>
              {page.id === 'home' ? (
                <HomePage />
              ) : page.id === 'library' ? (
                <LibraryPage />
              ) : page.id === 'settings' ? (
                <SettingsPage {...settings} />
              ) : (
                <EmptyPage page={page.id} />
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
