import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
} from 'lucide-react'
import {
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/shared/QueryState'
import { ImageWithFallback } from '@/components/shared/ImageWithFallback'
import { IMAGE_WIDTHS } from '@/lib/imageUrl'
import { ShareButton } from '@/components/shared/ShareButton'
import {
  fetchAttraction,
  fetchAttractions,
  fetchCity,
} from '@/features/cities/api'
import { googleMapsSearchUrl } from '@/features/cities/maps'
import { usePageMetadata } from '@/features/cities/usePageMetadata'

export function AttractionDetailPage() {
  const { cityId = '', placeId = '' } = useParams()
  const queryClient = useQueryClient()
  const cityQuery = useQuery({
    queryKey: ['cities', cityId],
    queryFn: () => fetchCity(cityId),
    enabled: Boolean(cityId),
  })
  const placeQuery = useQuery({
    queryKey: ['attractions', cityId, placeId],
    queryFn: () => fetchAttraction(cityId, placeId),
    enabled: Boolean(cityId) && Boolean(placeId),
    placeholderData: () =>
      queryClient
        .getQueryData<Awaited<ReturnType<typeof fetchAttractions>>>([
          'attractions',
          cityId,
        ])
        ?.find((place) => place.id === placeId),
  })
  usePageMetadata({
    title:
      placeQuery.data && cityQuery.data
        ? `${placeQuery.data.name} · ${cityQuery.data.name} · Tour Tracker`
        : 'Place guide · Tour Tracker',
    description:
      placeQuery.data?.long_description ||
      placeQuery.data?.description ||
      'Explore a recommended place with Tour Tracker.',
    image: placeQuery.data?.image_url || '',
  })

  if (cityQuery.isPending || placeQuery.isPending) {
    return <LoadingState label="Loading this place…" />
  }
  if (cityQuery.isError || placeQuery.isError) {
    const error = cityQuery.error ?? placeQuery.error
    return (
      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <BackToCity cityId={cityId} />
        <div className="mt-8">
          <ErrorState
            title="We couldn’t load this place"
            message={error?.message || 'Check your connection and try again.'}
            onRetry={() => {
              void cityQuery.refetch()
              void placeQuery.refetch()
            }}
          />
        </div>
      </section>
    )
  }
  if (!cityQuery.data || !placeQuery.data) {
    return (
      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <BackToCity cityId={cityId} />
        <div className="mt-8">
          <EmptyState
            title="Place not found"
            message="This place may have been removed, or the link may be out of date."
          />
        </div>
      </section>
    )
  }

  return (
    <AttractionStory
      key={placeId}
      city={cityQuery.data}
      place={placeQuery.data}
    />
  )
}

type City = NonNullable<Awaited<ReturnType<typeof fetchCity>>>
type Place = NonNullable<Awaited<ReturnType<typeof fetchAttraction>>>

function AttractionStory({ city, place }: { city: City; place: Place }) {
  const images = [
    ...new Set([place.image_url, ...place.gallery_image_urls]),
  ].filter(Boolean)
  const [activeImageIndex, setActiveImageIndex] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const { state } = useLocation()
  const navigate = useNavigate()
  const attractionsQuery = useQuery({
    queryKey: ['attractions', city.id],
    queryFn: () => fetchAttractions(city.id),
  })
  const places = attractionsQuery.data ?? []
  const position = places.findIndex((candidate) => candidate.id === place.id)
  const previousPlace = position > 0 ? places[position - 1] : undefined
  const nextPlace =
    position >= 0 && position < places.length - 1
      ? places[position + 1]
      : undefined

  function returnToChecklist(event: MouseEvent<HTMLAnchorElement>) {
    if (
      !state?.fromChecklist ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    event.preventDefault()
    void navigate(-1)
  }

  useLayoutEffect(() => {
    if (window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' })
    heading.current?.focus({ preventScroll: true })
  }, [])

  const cityUrl = `/cities/${city.id}`
  const returnUrl = `${cityUrl}#place-${place.id}`
  const placeNumber = String(place.sort_order).padStart(2, '0')

  return (
    <article className="guide-shell py-5 sm:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={returnUrl}
          onClick={returnToChecklist}
          className="guide-text-link"
        >
          <ArrowLeft aria-hidden="true" size={16} /> {city.name} checklist
        </Link>
        {position >= 0 ? (
          <nav
            aria-label="Place pager"
            className="flex items-center gap-2 text-sm"
          >
            <PagerArrow
              to={previousPlace && placeUrl(previousPlace)}
              state={state}
              label="Previous place"
              icon={<ChevronLeft aria-hidden="true" size={18} />}
            />
            <span className="text-guide-muted px-1 tabular-nums">
              Place {position + 1} of {places.length}
            </span>
            <PagerArrow
              to={nextPlace && placeUrl(nextPlace)}
              state={state}
              label="Next place"
              icon={<ChevronRight aria-hidden="true" size={18} />}
            />
          </nav>
        ) : null}
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-12">
        <div className="min-w-0 lg:sticky lg:top-24">
          <div className="shadow-lift bg-atlas-900 relative overflow-hidden rounded-[28px]">
            <ImageWithFallback
              src={images[activeImageIndex] ?? place.image_url}
              alt={`${place.name}, image ${activeImageIndex + 1}`}
              loading="eager"
              width={IMAGE_WIDTHS.hero}
              className="aspect-[4/3] sm:aspect-[3/2]"
            />
          </div>
          {images.length > 1 ? (
            <div
              role="group"
              aria-label={`${place.name} photo gallery`}
              className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-5"
            >
              {images.map((imageUrl, index) => (
                <button
                  key={imageUrl}
                  type="button"
                  aria-label={`Show image ${index + 1} of ${place.name}`}
                  aria-pressed={activeImageIndex === index}
                  onClick={() => setActiveImageIndex(index)}
                  className="aria-pressed:border-guide-accent aria-pressed:shadow-card overflow-hidden rounded-xl border-2 border-transparent p-0.5 opacity-70 transition hover:opacity-100 aria-pressed:opacity-100"
                >
                  <ImageWithFallback
                    src={imageUrl}
                    alt=""
                    width={IMAGE_WIDTHS.thumb}
                    className="aspect-square rounded-lg"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="min-w-0">
          <header>
            <p className="text-brass-600 text-xs font-semibold tracking-[0.2em] uppercase">
              Recommended place {placeNumber}
              <span aria-hidden="true"> · </span>
              <span className="text-guide-muted">{city.name}</span>
            </p>
            <h1
              ref={heading}
              tabIndex={-1}
              className="guide-display mt-3 text-4xl break-words sm:text-6xl"
            >
              {place.name}
            </h1>
            <p className="text-guide-muted mt-5 text-base leading-7 sm:text-lg">
              {place.description}
            </p>
            <div className="mt-6 flex flex-wrap items-start gap-2.5">
              <a
                href={googleMapsSearchUrl(place.name, city.name)}
                target="_blank"
                rel="noreferrer"
                className="guide-control guide-primary gap-2"
              >
                <MapPin aria-hidden="true" size={17} /> Find on Google Maps
              </a>
              <ShareButton
                title={`${place.name} · ${city.name} · Tour Tracker`}
                text={place.description}
              />
            </div>
          </header>

          {place.long_description.trim() ? (
            <section className="border-edge mt-8 border-t pt-6">
              <h2 className="guide-display text-2xl">About this place</h2>
              <p className="text-guide-muted mt-3 max-w-prose leading-7 whitespace-pre-line">
                {place.long_description}
              </p>
            </section>
          ) : null}
        </div>
      </div>

      {previousPlace || nextPlace ? (
        <nav
          aria-label="More places in this guide"
          className="border-edge mt-14 grid gap-4 border-t pt-8 sm:grid-cols-2"
        >
          {previousPlace ? (
            <PlaceLinkCard
              direction="previous"
              place={previousPlace}
              state={state}
            />
          ) : null}
          {nextPlace ? (
            <PlaceLinkCard direction="next" place={nextPlace} state={state} />
          ) : null}
        </nav>
      ) : null}

      <Link
        to={returnUrl}
        onClick={returnToChecklist}
        className="guide-text-link mt-8"
      >
        <ArrowLeft aria-hidden="true" size={16} /> Back to recommended places
      </Link>
    </article>
  )
}

function placeUrl(place: Place) {
  return `/cities/${place.city_id}/places/${place.id}`
}

function PagerArrow({
  to,
  state,
  label,
  icon,
}: {
  to?: string
  state: unknown
  label: string
  icon: ReactNode
}) {
  const className =
    'border-edge bg-card text-guide-ink grid size-11 place-items-center rounded-xl border shadow-sm transition'
  if (!to) {
    return (
      <span
        role="link"
        aria-disabled="true"
        aria-label={label}
        className={`${className} cursor-not-allowed opacity-40`}
      >
        {icon}
      </span>
    )
  }
  return (
    <Link
      to={to}
      replace
      state={state}
      aria-label={label}
      className={`${className} hover:border-guide-accent hover:text-guide-accent`}
    >
      {icon}
    </Link>
  )
}

function PlaceLinkCard({
  direction,
  place,
  state,
}: {
  direction: 'previous' | 'next'
  place: Place
  state: unknown
}) {
  const isNext = direction === 'next'
  const arrow = isNext ? (
    <ArrowRight
      aria-hidden="true"
      size={20}
      className="text-guide-accent shrink-0 transition group-hover:translate-x-1"
    />
  ) : (
    <ArrowLeft
      aria-hidden="true"
      size={20}
      className="text-guide-accent shrink-0 transition group-hover:-translate-x-1"
    />
  )
  const label = (
    <span className={`min-w-0 flex-1 ${isNext ? 'text-right' : ''}`}>
      <span className="text-brass-600 block text-xs font-semibold tracking-[0.16em] uppercase">
        {isNext ? 'Next place' : 'Previous place'}
      </span>
      <span className="guide-display mt-1 block text-xl leading-tight break-words">
        {place.name}
      </span>
    </span>
  )
  const image = (
    <ImageWithFallback
      src={place.image_url}
      alt=""
      width={IMAGE_WIDTHS.thumb}
      className="size-20 shrink-0 rounded-xl"
    />
  )

  return (
    <Link
      to={placeUrl(place)}
      replace
      state={state}
      className={`group border-edge bg-card shadow-card hover:shadow-lift flex items-center gap-4 rounded-2xl border p-3 transition hover:-translate-y-0.5 ${isNext ? 'sm:col-start-2' : ''}`}
    >
      {isNext ? (
        <>
          {label}
          {image}
          {arrow}
        </>
      ) : (
        <>
          {arrow}
          {image}
          {label}
        </>
      )}
    </Link>
  )
}
function BackToCity({ cityId }: { cityId: string }) {
  return (
    <Link to={`/cities/${cityId}`} className="guide-text-link">
      <ArrowLeft aria-hidden="true" size={16} /> Back to city
    </Link>
  )
}
