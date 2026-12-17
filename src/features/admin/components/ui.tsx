import {
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
  type ReactNode,
} from 'react'
import { CheckCircle2, ImageOff, X } from 'lucide-react'
import { IMAGE_WIDTHS, resizedImageUrl } from '@/lib/imageUrl'

const inputClass =
  'mt-1.5 block w-full rounded-xl border border-edge bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-mute/60 hover:border-atlas-700/40 focus:border-atlas-700 focus:ring-4 focus:ring-atlas-700/10'

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input {...props} className={`${inputClass} ${props.className ?? ''}`} />
  )
}

export function TextArea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>,
) {
  return (
    <textarea {...props} className={`${inputClass} ${props.className ?? ''}`} />
  )
}

export function Field({
  label,
  hint,
  className = '',
  children,
}: PropsWithChildren<{ label: string; hint?: string; className?: string }>) {
  return (
    <div className={className}>
      <label className="text-ink block text-sm font-medium">
        {label}
        {children}
      </label>
      {hint ? (
        <p className="text-mute mt-1.5 text-xs leading-5">{hint}</p>
      ) : null}
    </div>
  )
}

export function FormError({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
    >
      {message}
    </p>
  )
}

export function ImageThumb({
  src,
  alt,
  className,
}: {
  src: string
  alt: string
  className: string
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const [resizeFailedSrc, setResizeFailedSrc] = useState<string | null>(null)
  if (!src.trim() || failedSrc === src) {
    return (
      <div
        aria-hidden="true"
        className={`${className} bg-atlas-100 text-atlas-700/50 contours flex items-center justify-center`}
      >
        <ImageOff size={18} />
      </div>
    )
  }
  const displaySrc =
    resizeFailedSrc === src ? src : resizedImageUrl(src, IMAGE_WIDTHS.thumb)
  return (
    <img
      src={displaySrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={`${className} object-cover`}
      onError={() =>
        displaySrc === src ? setFailedSrc(src) : setResizeFailedSrc(src)
      }
    />
  )
}

export function Chip({
  tone = 'neutral',
  children,
}: PropsWithChildren<{ tone?: 'neutral' | 'warn' | 'good' | 'ai' }>) {
  const tones = {
    neutral: 'bg-atlas-100 text-atlas-800',
    warn: 'bg-brass-100 text-brass-600',
    good: 'bg-atlas-100 text-atlas-700',
    ai: 'bg-atlas-800 text-atlas-200',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  )
}

export function IconButton({
  label,
  tone = 'default',
  children,
  ...props
}: {
  label: string
  tone?: 'default' | 'danger'
  children: ReactNode
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={`grid size-9 shrink-0 place-items-center rounded-lg transition-colors disabled:pointer-events-none disabled:opacity-30 ${
        tone === 'danger'
          ? 'text-red-700/80 hover:bg-red-50 hover:text-red-700'
          : 'text-mute hover:bg-atlas-100 hover:text-atlas-800'
      }`}
    >
      {children}
    </button>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`skeleton rounded-xl ${className}`} aria-hidden="true" />
  )
}

export function EmptyPanel({
  icon,
  title,
  message,
  children,
}: PropsWithChildren<{ icon: ReactNode; title: string; message: string }>) {
  return (
    <div className="border-edge bg-card/60 rise flex flex-col items-center rounded-3xl border border-dashed px-6 py-14 text-center">
      <span className="bg-atlas-100 text-atlas-700 mb-5 grid size-14 place-items-center rounded-2xl">
        {icon}
      </span>
      <h2 className="font-display text-ink text-2xl">{title}</h2>
      <p className="text-mute mt-2 max-w-md text-sm leading-6">{message}</p>
      {children ? <div className="mt-6">{children}</div> : null}
    </div>
  )
}

export function Toast({
  message,
  onDone,
}: {
  message: string
  onDone?: () => void
}) {
  const [visible, setVisible] = useState(true)
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  })
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(false)
      onDoneRef.current?.()
    }, 6500)
    return () => window.clearTimeout(timer)
  }, [message])
  if (!visible) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4">
      <div
        role="status"
        className="toast-in bg-atlas-950 pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl py-3 pr-3 pl-4 text-sm text-white shadow-[0_18px_50px_-12px_#0b1f18cc]"
      >
        <CheckCircle2 size={20} className="text-atlas-400 shrink-0" />
        <span className="leading-5">{message}</span>
        <button
          type="button"
          aria-label="Dismiss message"
          onClick={() => setVisible(false)}
          className="hover:bg-atlas-800 rounded-full p-1.5 text-white/70 hover:text-white"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string; icon?: ReactNode }[]
  onChange: (value: T) => void
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-atlas-100 inline-flex rounded-xl p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-all ${
            value === option.value
              ? 'text-atlas-800 bg-white shadow-sm'
              : 'text-mute hover:text-ink'
          }`}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function CompletionRing({
  percent,
  size = 44,
  strokeWidth = 4,
  tone = 'light',
}: {
  percent: number
  size?: number
  strokeWidth?: number
  tone?: 'light' | 'dark'
}) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const isDark = tone === 'dark'
  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${percent}% complete`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className={isDark ? 'stroke-white/15' : 'stroke-atlas-100'}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percent / 100)}
          className={`transition-[stroke-dashoffset] duration-700 ${
            isDark ? 'stroke-brass-400' : 'stroke-atlas-600'
          }`}
        />
      </svg>
      <span
        className={`absolute font-semibold ${isDark ? 'font-display text-2xl text-white' : 'text-ink text-[11px]'}`}
      >
        {percent}
      </span>
    </div>
  )
}
export function Avatar({ name }: { name: string }) {
  const initials =
    name
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join('') || '?'
  return (
    <span className="from-brass-400 to-atlas-600 grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br text-xs font-bold text-white">
      {initials}
    </span>
  )
}
