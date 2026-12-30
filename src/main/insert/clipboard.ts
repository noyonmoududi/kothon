import type { Clipboard, ClipboardItem } from 'electron'

export interface ClipboardDeps {
  clipboard: Pick<Clipboard, 'read' | 'readText' | 'write' | 'writeText' | 'clear'>
  Item: typeof ClipboardItem
}

type ItemData = ConstructorParameters<typeof ClipboardItem>[0]

/** The system clipboard: text in and out, and putting back whatever was there before. */
export function createClipboard({ clipboard, Item }: ClipboardDeps) {
  async function copy(item: ClipboardItem): Promise<ItemData> {
    const data: ItemData = {}
    for (const type of item.types) {
      try {
        const value = await item.getType(type)
        // Read into memory now: the clipboard is about to be overwritten.
        data[type] =
          value instanceof Blob
            ? new Blob([await value.arrayBuffer()], { type: value.type })
            : value
      } catch {
        // A format that cannot be read cannot be put back. The others still can.
      }
    }
    return data
  }

  return {
    readText: () => clipboard.readText(),
    writeText: (text: string) => clipboard.writeText(text),

    /** Resolves with the action that restores the current content. */
    async save(): Promise<() => Promise<void>> {
      const found = await clipboard.read()
      const wasEmpty = found.every((item) => item.types.length === 0)
      const saved: ItemData[] = []
      for (const item of found) saved.push(await copy(item))
      const items = saved.filter((data) => Object.keys(data).length > 0)
      return async () => {
        if (wasEmpty) clipboard.clear()
        // With nothing readable there is nothing to put back, so the clipboard is left alone.
        else if (items.length > 0) await clipboard.write(items.map((data) => new Item(data)))
      }
    },
  }
}

export type TextClipboard = ReturnType<typeof createClipboard>
