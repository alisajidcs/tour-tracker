import { useState } from 'react'
import { ImageOff } from 'lucide-react'
import { IMAGE_WIDTHS, resizedImageUrl, type ImageWidth } from '@/lib/imageUrl'
import { cn } from '@/lib/utils'

type ImageWithFallbackProps = {
  src: string
  alt: string
  className?: string
  imageClassName?: string
  loading?: 'eager' | 'lazy'
  width?: ImageWidth
}

export function ImageWithFallback({
  src,
  alt,
  className,
  imageClassName,
  loading = 'lazy',
  width = IMAGE_WIDTHS.card,
}: ImageWithFallbackProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const [resizeFailedSrc, setResizeFailedSrc] = useState<string | null>(null)
  const failed = failedSrc === src
  const displaySrc = resizeFailedSrc === src ? src : resizedImageUrl(src, width)

  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-100 via-stone-100 to-amber-50 text-emerald-900/50',
        className,
      )}
    >
      {failed || !src ? (
        <div
          className="flex flex-col items-center gap-2 p-4 text-center"
          role="img"
          aria-label={`${alt} image unavailable`}
        >
          <ImageOff aria-hidden="true" size={25} />
          <span className="text-xs">Image unavailable</span>
        </div>
      ) : (
        <img
          src={displaySrc}
          alt={alt}
          loading={loading}
          decoding="async"
          onError={() =>
            displaySrc === src ? setFailedSrc(src) : setResizeFailedSrc(src)
          }
          className={cn(
            'absolute inset-0 size-full object-cover',
            imageClassName,
          )}
        />
      )}
    </div>
  )
}
