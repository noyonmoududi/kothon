import { MicIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import logoUrl from '../../../../resources/logo.svg'
import * as AlertDialog from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import * as Card from '@/components/ui/card'
import * as Command from '@/components/ui/command'
import * as Dialog from '@/components/ui/dialog'
import * as DropdownMenu from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import * as Select from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import * as Sheet from '@/components/ui/sheet'
import * as Sidebar from '@/components/ui/sidebar'
import { Skeleton } from '@/components/ui/skeleton'
import { Slider } from '@/components/ui/slider'
import { Toaster } from '@/components/ui/sonner'
import { Switch } from '@/components/ui/switch'
import * as Table from '@/components/ui/table'
import * as Tabs from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import * as Tooltip from '@/components/ui/tooltip'
import { setTheme, useTheme, type Theme } from '@/lib/theme'

const THEMES: { value: Theme; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

// Full class names so Tailwind can find them.
const TOKENS = [
  ['background', 'bg-background'],
  ['foreground', 'bg-foreground'],
  ['card', 'bg-card'],
  ['popover', 'bg-popover'],
  ['primary', 'bg-primary'],
  ['primary-foreground', 'bg-primary-foreground'],
  ['secondary', 'bg-secondary'],
  ['muted', 'bg-muted'],
  ['muted-foreground', 'bg-muted-foreground'],
  ['accent', 'bg-accent'],
  ['destructive', 'bg-destructive'],
  ['border', 'bg-border'],
  ['input', 'bg-input'],
  ['ring', 'bg-ring'],
  ['sidebar', 'bg-sidebar'],
  ['brand', 'bg-brand'],
  ['brand-foreground', 'bg-brand-foreground'],
  ['brand-deep', 'bg-brand-deep'],
  ['brand-accent', 'bg-brand-accent'],
] as const

/** `name` matches the file in `components/ui`, so the E2E test can check none is missing. */
function Demo({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section data-gallery={name} className="space-y-3 rounded-lg border p-4">
      <h2 className="text-sm font-medium text-muted-foreground">{name}</h2>
      {children}
    </section>
  )
}

export default function Gallery() {
  const theme = useTheme()

  return (
    <Tooltip.TooltipProvider>
      <main className="mx-auto max-w-5xl space-y-6 p-6">
        <header className="flex flex-wrap items-center gap-3">
          {[16, 24, 32, 64].map((size) => (
            <img key={size} src={logoUrl} width={size} height={size} alt={`Logo ${size} px`} />
          ))}
          <h1 className="mr-auto text-2xl font-semibold">Component gallery</h1>
          {THEMES.map(({ value, label }) => (
            <Button
              key={value}
              variant={theme === value ? 'default' : 'outline'}
              aria-pressed={theme === value}
              onClick={() => setTheme(value)}
            >
              {label}
            </Button>
          ))}
          <Button variant="ghost" asChild>
            <a href="#/">Back</a>
          </Button>
        </header>

        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6" aria-label="Color tokens">
          {TOKENS.map(([name, className]) => (
            <li key={name} className="space-y-1 text-xs">
              <div className={`h-10 rounded-md border ${className}`} />
              {name}
            </li>
          ))}
        </ul>

        <div className="grid gap-4 md:grid-cols-2">
          <Demo name="button">
            <div className="flex flex-wrap gap-2">
              <Button>Default</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="destructive">Destructive</Button>
              <Button className="bg-brand text-brand-foreground">
                <MicIcon />
                Brand
              </Button>
              <Button size="icon" aria-label="Record">
                <MicIcon />
              </Button>
            </div>
          </Demo>
          <Demo name="card">
            <Card.Card>
              <Card.CardHeader>
                <Card.CardTitle>Card title</Card.CardTitle>
                <Card.CardDescription>Short description.</Card.CardDescription>
              </Card.CardHeader>
              <Card.CardContent>Card content.</Card.CardContent>
            </Card.Card>
          </Demo>
          <Demo name="input">
            <Input aria-label="Sample input" placeholder="Type here" />
          </Demo>
          <Demo name="textarea">
            <Textarea aria-label="Sample textarea" placeholder="Longer text" />
          </Demo>
          <Demo name="input-group">
            <InputGroup>
              <InputGroupAddon>
                <MicIcon />
              </InputGroupAddon>
              <InputGroupInput aria-label="Sample input group" placeholder="Say something" />
            </InputGroup>
          </Demo>
          <Demo name="label">
            <Label htmlFor="gallery-name">Name</Label>
            <Input id="gallery-name" />
          </Demo>
          <Demo name="select">
            <Select.Select>
              <Select.SelectTrigger aria-label="Language">
                <Select.SelectValue placeholder="Pick a language" />
              </Select.SelectTrigger>
              <Select.SelectContent>
                <Select.SelectItem value="en">English</Select.SelectItem>
                <Select.SelectItem value="bn">Bangla</Select.SelectItem>
              </Select.SelectContent>
            </Select.Select>
          </Demo>
          <Demo name="switch">
            <div className="flex items-center gap-2">
              <Switch id="gallery-switch" defaultChecked />
              <Label htmlFor="gallery-switch">Local only</Label>
            </div>
          </Demo>
          <Demo name="slider">
            <Slider defaultValue={[40]} max={100} aria-label="Volume" />
          </Demo>
          <Demo name="tabs">
            <Tabs.Tabs defaultValue="one">
              <Tabs.TabsList>
                <Tabs.TabsTrigger value="one">One</Tabs.TabsTrigger>
                <Tabs.TabsTrigger value="two">Two</Tabs.TabsTrigger>
              </Tabs.TabsList>
              <Tabs.TabsContent value="one">First tab.</Tabs.TabsContent>
              <Tabs.TabsContent value="two">Second tab.</Tabs.TabsContent>
            </Tabs.Tabs>
          </Demo>
          <Demo name="badge">
            <div className="flex gap-2">
              <Badge>Default</Badge>
              <Badge variant="secondary">Secondary</Badge>
              <Badge variant="outline">Outline</Badge>
              <Badge variant="destructive">Destructive</Badge>
            </div>
          </Demo>
          <Demo name="progress">
            <Progress value={60} aria-label="Progress" />
          </Demo>
          <Demo name="separator">
            <p>Above</p>
            <Separator />
            <p>Below</p>
          </Demo>
          <Demo name="scroll-area">
            <ScrollArea className="h-24 rounded-md border p-2">
              {Array.from({ length: 12 }, (_, index) => (
                <p key={index}>Line {index + 1}</p>
              ))}
            </ScrollArea>
          </Demo>
          <Demo name="tooltip">
            <Tooltip.Tooltip>
              <Tooltip.TooltipTrigger asChild>
                <Button variant="outline">Hover or focus</Button>
              </Tooltip.TooltipTrigger>
              <Tooltip.TooltipContent>Tooltip text</Tooltip.TooltipContent>
            </Tooltip.Tooltip>
          </Demo>
          <Demo name="dialog">
            <Dialog.Dialog>
              <Dialog.DialogTrigger asChild>
                <Button variant="outline">Open dialog</Button>
              </Dialog.DialogTrigger>
              <Dialog.DialogContent>
                <Dialog.DialogHeader>
                  <Dialog.DialogTitle>Dialog title</Dialog.DialogTitle>
                  <Dialog.DialogDescription>Dialog description.</Dialog.DialogDescription>
                </Dialog.DialogHeader>
              </Dialog.DialogContent>
            </Dialog.Dialog>
          </Demo>
          <Demo name="alert-dialog">
            <AlertDialog.AlertDialog>
              <AlertDialog.AlertDialogTrigger asChild>
                <Button variant="outline">Open alert dialog</Button>
              </AlertDialog.AlertDialogTrigger>
              <AlertDialog.AlertDialogContent>
                <AlertDialog.AlertDialogHeader>
                  <AlertDialog.AlertDialogTitle>Delete the note?</AlertDialog.AlertDialogTitle>
                  <AlertDialog.AlertDialogDescription>
                    This cannot be undone.
                  </AlertDialog.AlertDialogDescription>
                </AlertDialog.AlertDialogHeader>
                <AlertDialog.AlertDialogFooter>
                  <AlertDialog.AlertDialogCancel>Deny</AlertDialog.AlertDialogCancel>
                  <AlertDialog.AlertDialogAction>Approve</AlertDialog.AlertDialogAction>
                </AlertDialog.AlertDialogFooter>
              </AlertDialog.AlertDialogContent>
            </AlertDialog.AlertDialog>
          </Demo>
          <Demo name="sheet">
            <Sheet.Sheet>
              <Sheet.SheetTrigger asChild>
                <Button variant="outline">Open sheet</Button>
              </Sheet.SheetTrigger>
              <Sheet.SheetContent>
                <Sheet.SheetHeader>
                  <Sheet.SheetTitle>Sheet title</Sheet.SheetTitle>
                  <Sheet.SheetDescription>Sheet description.</Sheet.SheetDescription>
                </Sheet.SheetHeader>
              </Sheet.SheetContent>
            </Sheet.Sheet>
          </Demo>
          <Demo name="dropdown-menu">
            <DropdownMenu.DropdownMenu>
              <DropdownMenu.DropdownMenuTrigger asChild>
                <Button variant="outline">Open menu</Button>
              </DropdownMenu.DropdownMenuTrigger>
              <DropdownMenu.DropdownMenuContent>
                <DropdownMenu.DropdownMenuItem>Copy</DropdownMenu.DropdownMenuItem>
                <DropdownMenu.DropdownMenuItem>Rename</DropdownMenu.DropdownMenuItem>
              </DropdownMenu.DropdownMenuContent>
            </DropdownMenu.DropdownMenu>
          </Demo>
          <Demo name="command">
            <Command.Command label="Commands" className="h-auto border">
              <Command.CommandInput placeholder="Search commands" />
              <Command.CommandList>
                <Command.CommandEmpty>No results.</Command.CommandEmpty>
                <Command.CommandGroup heading="Actions">
                  <Command.CommandItem>Start dictation</Command.CommandItem>
                  <Command.CommandItem>Open settings</Command.CommandItem>
                </Command.CommandGroup>
              </Command.CommandList>
            </Command.Command>
          </Demo>
          <Demo name="sidebar">
            <Sidebar.SidebarProvider className="min-h-0">
              <Sidebar.Sidebar collapsible="none" className="rounded-md border">
                <Sidebar.SidebarContent>
                  <Sidebar.SidebarGroup>
                    <Sidebar.SidebarMenu>
                      <Sidebar.SidebarMenuItem>
                        <Sidebar.SidebarMenuButton isActive>Home</Sidebar.SidebarMenuButton>
                      </Sidebar.SidebarMenuItem>
                      <Sidebar.SidebarMenuItem>
                        <Sidebar.SidebarMenuButton>Dictate</Sidebar.SidebarMenuButton>
                      </Sidebar.SidebarMenuItem>
                    </Sidebar.SidebarMenu>
                  </Sidebar.SidebarGroup>
                </Sidebar.SidebarContent>
              </Sidebar.Sidebar>
            </Sidebar.SidebarProvider>
          </Demo>
          <Demo name="table">
            <Table.Table>
              <Table.TableHeader>
                <Table.TableRow>
                  <Table.TableHead>Provider</Table.TableHead>
                  <Table.TableHead>Status</Table.TableHead>
                </Table.TableRow>
              </Table.TableHeader>
              <Table.TableBody>
                <Table.TableRow>
                  <Table.TableCell>Sample</Table.TableCell>
                  <Table.TableCell>Ready</Table.TableCell>
                </Table.TableRow>
              </Table.TableBody>
            </Table.Table>
          </Demo>
          <Demo name="skeleton">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </Demo>
          <Demo name="sonner">
            <Button variant="outline" onClick={() => toast.success('Saved to notes')}>
              Show toast
            </Button>
          </Demo>
        </div>
      </main>
      <Toaster />
    </Tooltip.TooltipProvider>
  )
}
