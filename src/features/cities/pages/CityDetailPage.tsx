import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/shared/QueryState'
import { ImageWithFallback } from '@/components/shared/ImageWithFallback'
import { IMAGE_WIDTHS } from '@/lib/imageUrl'
import { ShareButton } from '@/components/shared/ShareButton'
import { fetchAttractions, fetchCity } from '@/features/cities/api'
import { ChecklistExperience } from '@/features/checklist/components/ChecklistExperience'
import { usePageMetadata } from '@/features/cities/usePageMetadata'

export function CityDetailPage() {
  const { cityId = '' } = useParams()
  const cityQuery = useQuery({
    queryKey: ['cities', cityId],
    queryFn: () => fetchCity(cityId),
    enabled: Boolean(cityId),
  })
  const attractionsQuery = useQuery({
    queryKey: ['attractions', cityId],
    queryFn: () => fetchAttractions(cityId),
    enabled: Boolean(cityId) && cityQuery.isSuccess && Boolean(cityQuery.data),
  })
  usePageMetadata({
    title: cityQuery.data
      ? `${cityQuery.data.name} city guide · Tour Tracker`
      : 'City guide · Tour Tracker',
    description:
      cityQuery.data?.description ||
      'Explore recommended places with Tour Tracker.',
    image: cityQuery.data?.image_url || '',
  })

  if (cityQuery.isPending)
    return <LoadingState label="Loading this city guide…" />
  if (cityQuery.isError) {
    return (
      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <BackToCities />
        <div className="mt-8">
          <ErrorState
            title="We couldn’t load this city guide"
            message={
              cityQuery.error.message || 'Check your connection and try again.'
            }
            onRetry={() => void cityQuery.refetch()}
          />
        </div>
      </section>
    )
  }
  if (!cityQuery.data) {
    return (
      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <BackToCities />
        <div className="mt-8">
          <EmptyState
            title="City guide not found"
            message="This city may have been removed, or the link may be out of date."
          />
        </div>
      </section>
    )
  }

  const city = cityQuery.data
  const intro = city.description.trim()
  const firstSentence = intro.match(/^.{1,180}?[.!?](?=\s|$)/s)?.[0]
  const summary =
    intro.length > 180
      ? firstSentence || intro.slice(0, 177).replace(/\s+\S*$/, '') + '…'
      : intro

  return (
    <div className="guide-shell py-5 sm:py-8">
      <BackToCities />
      <header className="on-dark bg-atlas-900 relative mt-2 flex min-h-[22rem] items-end overflow-hidden rounded-[32px] shadow-[0_40px_80px_-40px_#0b1f18] sm:min-h-[28rem]">
        <ImageWithFallback
          src={city.image_url}
          alt={`View of ${city.name}`}
          loading="eager"
          width={IMAGE_WIDTHS.hero}
          className="absolute inset-0"
        />
        <div className="from-atlas-950 via-atlas-950/80 to-atlas-950/20 pointer-events-none absolute inset-0 bg-gradient-to-t from-40% via-70%" />
        <div className="relative w-full max-w-3xl min-w-0 p-6 text-white sm:p-10">
          <p className="text-brass-400 text-xs font-semibold tracking-[0.22em] uppercase">
            City guide
          </p>
          <h1 className="guide-display mt-3 text-5xl break-words sm:text-7xl">
            {city.name}
          </h1>
          <p className="mt-4 max-w-prose text-base leading-7 text-white/80 sm:text-lg">
            {summary}
          </p>
          <div className="mt-6 flex flex-wrap items-start gap-2.5">
            <a
              href="#recommended-places"
              className="bg-brass-400 text-atlas-950 hover:bg-brass-400/90 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-lg shadow-black/20 transition hover:-translate-y-0.5"
            >
              <ArrowDown size={17} aria-hidden="true" /> Jump to places
            </a>
            <ShareButton
              title={`${city.name} city guide · Tour Tracker`}
              text={city.description}
              onDark
            />
          </div>
        </div>
      </header>

      {summary !== intro ? (
        <details className="border-edge bg-card shadow-card text-guide-muted mt-5 max-w-3xl rounded-2xl border px-5 text-sm leading-6">
          <summary className="text-guide-accent w-fit cursor-pointer py-3 font-semibold">
            About this city
          </summary>
          <p className="pb-4 whitespace-pre-line">{intro}</p>
        </details>
      ) : null}

      <section
        id="recommended-places"
        tabIndex={-1}
        aria-label="Place checklist"
        className="scroll-mt-20 pt-12"
      >
        {attractionsQuery.isPending ? (
          <LoadingState label="Loading recommended places…" />
        ) : attractionsQuery.isError ? (
          <ErrorState
            title="We couldn’t load the recommended places"
            message={
              attractionsQuery.error.message ||
              'Check your connection and try again.'
            }
            onRetry={() => void attractionsQuery.refetch()}
          />
        ) : attractionsQuery.data.length === 0 ? (
          <EmptyState
            title="No places in this guide yet"
            message="Recommended places will appear here once they’ve been added to this city."
          />
        ) : (
          <ChecklistExperience
            attractions={attractionsQuery.data}
            cityName={city.name}
          />
        )}
      </section>
    </div>
  )
}
function BackToCities() {
  return (
    <Link to="/" className="guide-text-link mb-3">
      <ArrowLeft aria-hidden="true" size={16} /> All cities
    </Link>
  )
}
