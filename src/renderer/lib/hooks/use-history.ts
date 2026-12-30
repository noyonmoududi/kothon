import type { HistoryPage } from '@shared/history'
import { useEffect, useState } from 'react'

/** Saved dictations, newest first, kept up to date. `failed` means they could not be read. */
export function useHistory(query: string, limit: number) {
  const [page, setPage] = useState<HistoryPage>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    // An answer to an older search must not replace a newer one.
    let latest = 0
    let gone = false
    const load = async () => {
      const request = ++latest
      const result = await window.kothon.listHistory({ query, limit })
      if (gone || request !== latest) return
      setFailed(!result.ok)
      if (result.ok) setPage(result.data)
    }
    void load()
    const unsubscribe = window.kothon.onHistoryChanged(() => void load())
    return () => {
      gone = true
      unsubscribe()
    }
  }, [query, limit])

  return { page, failed }
}
