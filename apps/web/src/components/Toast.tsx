import { useEffect } from 'react'

const VISIBLE_MS = 4000

export const Toast = ({ message, onDone }: { message: string; onDone: () => void }) => {
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(onDone, VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [message, onDone])

  return (
    <div role="status" className="fixed right-6 bottom-6">
      {message && <p className="rounded-md bg-ink px-4 py-3 text-surface">{message}</p>}
    </div>
  )
}
