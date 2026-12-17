import { useEffect, useId, useRef, type PropsWithChildren } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

export function Dialog({
  title,
  eyebrow,
  size = 'default',
  onClose,
  busy = false,
  children,
}: PropsWithChildren<{
  title: string
  eyebrow?: string
  size?: 'default' | 'wide'
  onClose: () => void
  busy?: boolean
}>) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const dialog = ref.current!
    if (dialog.showModal) dialog.showModal()
    else dialog.setAttribute('open', '')
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      dialog.close?.()
      previous?.focus()
    }
  }, [])
  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-modal="true"
      data-size={size}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      className="editor-dialog"
    >
      <div className="border-edge sticky top-0 z-10 flex items-start justify-between gap-4 border-b bg-[#fffdf8]/95 px-6 py-5 backdrop-blur">
        <div>
          {eyebrow ? (
            <p className="text-atlas-700 text-[11px] font-semibold tracking-[0.16em] uppercase">
              {eyebrow}
            </p>
          ) : null}
          <h2
            id={titleId}
            className="font-display text-ink mt-0.5 text-2xl tracking-tight"
          >
            {title}
          </h2>
        </div>
        <button
          type="button"
          aria-label="Close dialog"
          disabled={busy}
          onClick={onClose}
          className="text-mute hover:bg-atlas-100 hover:text-ink -mt-1 -mr-2 rounded-full p-2 transition-colors disabled:opacity-40"
        >
          <X size={20} />
        </button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>,
    document.body,
  )
}
