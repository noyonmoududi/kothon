/** Every page of the main window (SPEC section 5). Routes are `#/<id>`. */
export const PAGES = [
  { id: 'home', title: 'Home' },
  { id: 'dictate', title: 'Dictate' },
  { id: 'converse', title: 'Converse' },
  { id: 'commands', title: 'Commands' },
  { id: 'library', title: 'Library' },
  { id: 'meetings', title: 'Meetings' },
  { id: 'developer', title: 'Developer' },
  { id: 'settings', title: 'Settings' },
] as const

export type PageId = (typeof PAGES)[number]['id']
