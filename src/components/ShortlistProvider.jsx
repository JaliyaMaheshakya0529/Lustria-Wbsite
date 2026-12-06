import { useEffect, useState } from 'react'
import { ShortlistContext } from '../hooks/useShortlist'
import { readSavedShortlist, shortlistLimit, shortlistStorageKey } from '../utils/shortlist'

export function ShortlistProvider({ children }) {
  const [ids, setIds] = useState(() => readSavedShortlist() ?? [])
  const [announcement, setAnnouncement] = useState(null)

  useEffect(() => {
    function sync(event) {
      if (event.key === shortlistStorageKey || event.key === null) {
        setIds(readSavedShortlist() ?? [])
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  useEffect(() => {
    if (!announcement) return
    const timer = setTimeout(() => setAnnouncement(null), 4500)
    return () => clearTimeout(timer)
  }, [announcement])

  function update(id, save) {
    const current = readSavedShortlist() ?? ids
    if (save && current.includes(id)) return
    if (save && current.length >= shortlistLimit) {
      setAnnouncement({ text: 'Your shortlist is full. Remove a piece before saving another.', visible: true })
      return
    }
    const next = save ? [...current, id] : current.filter(value => value !== id)
    setIds(next)
    try {
      window.localStorage.setItem(shortlistStorageKey, JSON.stringify(next))
      setAnnouncement({ text: save ? 'Piece saved to your shortlist.' : 'Piece removed from your shortlist.' })
    } catch {
      setAnnouncement({ text: 'Your shortlist is available while this page is open.', visible: true })
    }
  }

  return (
    <ShortlistContext.Provider value={{ ids, update }}>
      {children}
      <p className={announcement?.visible ? 'shortlist-notice' : 'shortlist-announcement'} role="status">{announcement?.text}</p>
    </ShortlistContext.Provider>
  )
}
