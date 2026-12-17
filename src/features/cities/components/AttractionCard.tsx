import { ArrowUpRight, CircleCheck, MapPin } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { ImageWithFallback } from '@/components/shared/ImageWithFallback'
import type { Database } from '@/types/database'
import { googleMapsSearchUrl } from '@/features/cities/maps'
import { rememberChecklistPosition } from '@/features/cities/guideNavigation'

type Attraction = Database['public']['Tables']['attractions']['Row']

type AttractionCardProps = {
  attraction: Attraction
  visited: boolean
  cityName?: string
  disabled?: boolean
  error?: string
  onRetry?: () => void
  onVisitedChange: (visited: boolean) => void
}

export function AttractionCard({
  attraction,
  visited,
  cityName = '',
  disabled = false,
  error,
  onRetry,
  onVisitedChange,
}: AttractionCardProps) {
  const location = useLocation()
  const placeUrl = `/cities/${attraction.city_id}/places/${attraction.id}`
  const placeId = `place-${attraction.id}`

  return (
    <article
      id={placeId}
      className="border-edge bg-card shadow-card hover:shadow-lift flex min-w-0 scroll-mt-4 flex-col overflow-hidden rounded-3xl border transition duration-300 hover:-translate-y-0.5"
    >
      <Link
        to={placeUrl}
        state={{ fromChecklist: true }}
        id={`${placeId}-link`}
        aria-label={`View ${attraction.name}`}
        onClick={(event) => {
          if (
            !event.metaKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            !event.altKey
          ) {
            rememberChecklistPosition(location.key, placeId)
          }
        }}
        className="group block outline-offset-[-4px]"
      >
        <div className="relative overflow-hidden">
          <ImageWithFallback
            src={attraction.image_url}
            alt={`View of ${attraction.name}`}
            className="aspect-[3/2] transition duration-700 group-hover:scale-[1.04]"
          />
          {visited ? (
            <span
              aria-hidden="true"
              className="bg-atlas-700 absolute top-3 right-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-white shadow-lg"
            >
              <CircleCheck size={14} /> Visited
            </span>
          ) : null}
        </div>
        <div className="flex min-h-11 items-baseline gap-3 px-5 pt-4">
          <span
            className="bg-atlas-100 text-atlas-800 shrink-0 rounded-md px-1.5 py-0.5 text-xs font-bold tabular-nums"
            aria-label={`Recommended position ${attraction.sort_order}`}
          >
            {String(attraction.sort_order).padStart(2, '0')}
          </span>
          <h3 className="guide-display min-w-0 text-xl leading-tight break-words">
            {attraction.name}
          </h3>
          <ArrowUpRight
            aria-hidden="true"
            size={16}
            className="text-guide-accent ml-auto shrink-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </div>
      </Link>
      <p className="text-guide-muted mt-2 line-clamp-3 px-5 text-sm leading-6">
        {attraction.description}
      </p>
      {error ? (
        <div
          role="alert"
          className="mx-5 mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-11 font-semibold underline"
          >
            Try again
          </button>
        </div>
      ) : null}
      <div className="mt-auto px-5 pt-4 pb-5">
        <div className="border-edge flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t pt-4">
          <label className="guide-control cursor-pointer gap-2">
            <input
              type="checkbox"
              id={`visit-${attraction.id}`}
              aria-label={`${visited ? 'Visited' : 'Mark visited'}: ${attraction.name}`}
              checked={visited}
              aria-disabled={disabled || undefined}
              onClick={(event) => {
                if (disabled) event.preventDefault()
              }}
              onChange={(event) => {
                if (!disabled) onVisitedChange(event.currentTarget.checked)
              }}
              className="accent-guide-accent size-4"
            />
            {visited ? 'Visited' : 'Mark visited'}
          </label>
          <a
            href={googleMapsSearchUrl(attraction.name, cityName)}
            target="_blank"
            rel="noreferrer"
            className="guide-text-link"
          >
            <MapPin aria-hidden="true" size={16} /> Open in Maps
          </a>
        </div>
      </div>
    </article>
  )
}
