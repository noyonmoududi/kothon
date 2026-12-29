import logoUrl from '../../../../resources/logo.svg'
import { Button } from '@/components/ui/button'
import * as Sidebar from '@/components/ui/sidebar'
import { navigate } from '@/lib/route'
import { APP_NAME } from '@shared/constants'
import { PAGES, type PageId } from '@shared/pages'
import { PAGE_ICONS } from './page-icons'

const TEXT = { nav: 'Pages', mode: 'Mode: none yet', status: 'Ready' }

export function AppSidebar({ current }: { current: PageId }) {
  return (
    <Sidebar.Sidebar collapsible="icon">
      <Sidebar.SidebarHeader>
        <div className="flex items-center gap-2 p-1">
          <img src={logoUrl} width={24} height={24} alt="" />
          <span className="font-semibold group-data-[collapsible=icon]:hidden">{APP_NAME}</span>
        </div>
      </Sidebar.SidebarHeader>

      <Sidebar.SidebarContent>
        <Sidebar.SidebarGroup>
          <nav aria-label={TEXT.nav}>
            <Sidebar.SidebarMenu>
              {PAGES.map((page) => {
                const Icon = PAGE_ICONS[page.id]
                return (
                  <Sidebar.SidebarMenuItem key={page.id}>
                    <Sidebar.SidebarMenuButton
                      isActive={page.id === current}
                      aria-current={page.id === current ? 'page' : undefined}
                      tooltip={page.title}
                      onClick={() => navigate(page.id)}
                    >
                      <Icon aria-hidden />
                      <span>{page.title}</span>
                    </Sidebar.SidebarMenuButton>
                  </Sidebar.SidebarMenuItem>
                )
              })}
            </Sidebar.SidebarMenu>
          </nav>
        </Sidebar.SidebarGroup>
      </Sidebar.SidebarContent>

      <Sidebar.SidebarFooter>
        <Button
          variant="outline"
          size="sm"
          disabled
          className="group-data-[collapsible=icon]:hidden"
        >
          {TEXT.mode}
        </Button>
        <p role="status" className="flex items-center gap-2 px-2 text-xs text-muted-foreground">
          <span className="size-2 shrink-0 rounded-full bg-brand" aria-hidden />
          <span className="group-data-[collapsible=icon]:sr-only">{TEXT.status}</span>
        </p>
      </Sidebar.SidebarFooter>
    </Sidebar.Sidebar>
  )
}
