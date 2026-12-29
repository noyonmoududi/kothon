import { useEffect, useState } from 'react'
import * as Command from '@/components/ui/command'
import { navigate } from '@/lib/route'
import { PAGES, type PageId } from '@shared/pages'
import { PAGE_ICONS } from './page-icons'

const TEXT = {
  title: 'Command palette',
  description: 'Go to a page',
  search: 'Search pages…',
  empty: 'No page matches.',
  group: 'Go to',
}

/** Skeleton: it only navigates for now. Opens with Ctrl+K. */
export function CommandPalette() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      setOpen((value) => !value)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const go = (page: PageId) => {
    navigate(page)
    setOpen(false)
  }

  return (
    <Command.CommandDialog
      open={open}
      onOpenChange={setOpen}
      title={TEXT.title}
      description={TEXT.description}
    >
      <Command.Command>
        <Command.CommandInput placeholder={TEXT.search} />
        <Command.CommandList>
          <Command.CommandEmpty>{TEXT.empty}</Command.CommandEmpty>
          <Command.CommandGroup heading={TEXT.group}>
            {PAGES.map((page) => {
              const Icon = PAGE_ICONS[page.id]
              return (
                <Command.CommandItem key={page.id} onSelect={() => go(page.id)}>
                  <Icon aria-hidden />
                  {page.title}
                </Command.CommandItem>
              )
            })}
          </Command.CommandGroup>
        </Command.CommandList>
      </Command.Command>
    </Command.CommandDialog>
  )
}
