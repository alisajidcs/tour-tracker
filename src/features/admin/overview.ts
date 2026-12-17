export type OverviewCity = { id: string; name: string }

export type OverviewPlace = {
  city_id: string
  image_url: string
  long_description: string
}

export type CityHealth = {
  placeCount: number
  withImage: number
  withDetails: number
  percent: number
}

export type CatalogSummary = {
  cityCount: number
  placeCount: number
  placesMissingImage: number
  placesMissingDetails: number
  completeness: number
  emptyCityIds: string[]
  byCity: Record<string, CityHealth>
}

function percentOf(done: number, total: number) {
  return total === 0 ? 0 : Math.round((done / total) * 100)
}

export function summarizeCatalog(
  cities: readonly OverviewCity[],
  places: readonly OverviewPlace[],
): CatalogSummary {
  const byCity: Record<string, CityHealth> = {}
  for (const city of cities) {
    byCity[city.id] = {
      placeCount: 0,
      withImage: 0,
      withDetails: 0,
      percent: 0,
    }
  }

  let withImage = 0
  let withDetails = 0
  let placeCount = 0
  for (const place of places) {
    const health = byCity[place.city_id]
    if (!health) continue
    const hasImage = place.image_url.trim() !== ''
    const hasDetails = place.long_description.trim() !== ''
    health.placeCount += 1
    placeCount += 1
    if (hasImage) {
      health.withImage += 1
      withImage += 1
    }
    if (hasDetails) {
      health.withDetails += 1
      withDetails += 1
    }
  }

  for (const health of Object.values(byCity)) {
    health.percent = percentOf(
      health.withImage + health.withDetails,
      health.placeCount * 2,
    )
  }

  return {
    cityCount: cities.length,
    placeCount,
    placesMissingImage: placeCount - withImage,
    placesMissingDetails: placeCount - withDetails,
    completeness: percentOf(withImage + withDetails, placeCount * 2),
    emptyCityIds: cities
      .filter((city) => byCity[city.id].placeCount === 0)
      .map((city) => city.id),
    byCity,
  }
}

export function greetingFor(date: Date) {
  const hour = date.getHours()
  if (hour < 5) return 'Still up'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function displayNameFor(user: {
  email?: string | null
  user_metadata?: Record<string, unknown>
}) {
  const metadata = user.user_metadata ?? {}
  const fullName =
    typeof metadata.full_name === 'string'
      ? metadata.full_name
      : typeof metadata.name === 'string'
        ? metadata.name
        : ''
  const source = fullName.trim() || (user.email ?? '').split('@')[0] || ''
  const first = source.split(/[\s._-]+/).filter(Boolean)[0] ?? ''
  return first ? first[0].toUpperCase() + first.slice(1) : 'there'
}

export function timeAgo(isoDate: string, now: Date = new Date()) {
  const seconds = Math.max(
    0,
    (now.getTime() - new Date(isoDate).getTime()) / 1000,
  )
  const units: [number, string][] = [
    [86400 * 30, 'month'],
    [86400, 'day'],
    [3600, 'hour'],
    [60, 'minute'],
  ]
  for (const [size, name] of units) {
    if (seconds >= size) {
      const value = Math.floor(seconds / size)
      return `${value} ${name}${value === 1 ? '' : 's'} ago`
    }
  }
  return 'just now'
}
