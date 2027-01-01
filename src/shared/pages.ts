/** Every page of the main window. Routes are `#/<id>`. */
export const PAGES = [
  { id: 'home', title: 'Home' },
  { id: 'library', title: 'Library' },
  { id: 'settings', title: 'Settings' },
] as const

export type PageId = (typeof PAGES)[number]['id']
