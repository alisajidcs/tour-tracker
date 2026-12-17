import { useState } from 'react'
import { Check, Copy, Share2 } from 'lucide-react'

type ShareButtonProps = {
  title: string
  text: string
  onDark?: boolean
}

export function ShareButton({ title, text, onDark = false }: ShareButtonProps) {
  const [status, setStatus] = useState('')

  async function sharePage() {
    const page = new URL(window.location.href)
    page.hash = ''
    const url = page.href
    const shareData = { title, text, url }

    try {
      if (navigator.share) {
        await navigator.share(shareData)
        setStatus('Share sheet opened.')
        return
      }
      await navigator.clipboard.writeText(url)
      setStatus('Link copied.')
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      try {
        await navigator.clipboard.writeText(url)
        setStatus('Link copied.')
      } catch {
        setStatus(
          'Could not share this link. Copy the address from your browser.',
        )
      }
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void sharePage()}
        className={`gap-2 ${onDark ? 'inline-flex h-11 items-center rounded-xl px-4 text-sm font-semibold text-white ring-1 ring-white/30 transition hover:bg-white/10' : 'guide-control'}`}
      >
        {status === 'Link copied.' ? (
          <Check aria-hidden="true" size={16} />
        ) : status === 'Share sheet opened.' ? (
          <Share2 aria-hidden="true" size={16} />
        ) : (
          <Copy aria-hidden="true" size={16} />
        )}
        Share
      </button>
      <span
        role="status"
        className={`text-xs ${onDark ? 'text-white/70' : 'text-guide-muted'}`}
      >
        {status}
      </span>
    </div>
  )
}
