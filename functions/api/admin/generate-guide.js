const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions'
const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile'
const MAX_PLACE_COUNT = 20
const MAX_CANDIDATES = 24
const MAX_PROMPT_EXISTING_NAMES = 100
const REQUEST_TIMEOUT_MS = 25000

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'cache-control': 'no-store' },
  })
}

function normalizeName(name) {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

function readText(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

function readRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Send a JSON object.')
  }
  const mode = body.mode
  if (mode !== 'places' && mode !== 'city') {
    throw new HttpError(400, 'Mode must be "places" or "city".')
  }
  const cityName = readText(body.cityName, 120)
  if (!cityName) throw new HttpError(400, 'Enter a city name.')

  const count = body.count ?? 10
  if (!Number.isInteger(count) || count < 1 || count > MAX_PLACE_COUNT) {
    throw new HttpError(
      400,
      `Count must be a whole number from 1 to ${MAX_PLACE_COUNT}.`,
    )
  }

  const existingPlaceNames = Array.isArray(body.existingPlaceNames)
    ? body.existingPlaceNames
        .filter((name) => typeof name === 'string')
        .slice(0, 500)
        .map((name) => name.trim())
        .filter(Boolean)
    : []

  return {
    mode,
    cityName,
    cityDescription: readText(body.cityDescription, 1000),
    count,
    existingPlaceNames,
  }
}

async function requireAdmin(request, env, signal) {
  const match = /^Bearer\s+(\S+)$/i.exec(
    request.headers.get('authorization') ?? '',
  )
  if (!match) throw new HttpError(401, 'Sign in to use the generator.')

  const baseUrl = env.VITE_SUPABASE_URL?.replace(/\/$/, '')
  const publicKey = env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!baseUrl || !publicKey) {
    throw new HttpError(503, 'Supabase is not configured for this function.')
  }

  const url = new URL(`${baseUrl}/rest/v1/admin_users`)
  url.searchParams.set('select', 'user_id')
  url.searchParams.set('limit', '1')
  const response = await fetch(url, {
    headers: { apikey: publicKey, Authorization: `Bearer ${match[1]}` },
    signal,
  })
  if (response.status === 401 || response.status === 403) {
    throw new HttpError(401, 'Your session has expired. Sign in again.')
  }
  if (!response.ok) {
    throw new HttpError(502, 'Administrator access could not be verified.')
  }
  const rows = await response.json()
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpError(403, 'Administrator access is required.')
  }
}

function buildMessages({
  mode,
  cityName,
  cityDescription,
  existingPlaceNames,
  candidateCount,
}) {
  const context = cityDescription ? `\nCity context: ${cityDescription}` : ''
  const promptNames = existingPlaceNames
    .slice(-MAX_PROMPT_EXISTING_NAMES)
    .map((name) => name.slice(0, 80))
  const existing = promptNames.length
    ? `\nDo not suggest any of these places:\n${promptNames
        .map((name) => `- ${name}`)
        .join('\n')}`
    : ''
  const cityFields =
    mode === 'city'
      ? `  "cityDescription": "A concise two-sentence introduction to the city.",
  "cityWikipediaTitle": "Exact English Wikipedia article title for the city",
`
      : ''

  return [
    {
      role: 'system',
      content:
        'You write accurate, concise sightseeing guides. Reply with a single JSON object and nothing else. Never invent places; only include well-known attractions that really exist and have their own English Wikipedia article.',
    },
    {
      role: 'user',
      content: `Create a sightseeing guide for ${JSON.stringify(cityName)}.${context}${existing}

Suggest exactly ${candidateCount} notable attractions located in this city, most recommended first. Reply with this JSON structure:
{
${cityFields}  "places": [
    {
      "name": "Attraction name",
      "description": "One or two factual sentences.",
      "longDescription": "One or two sentences of useful visitor context.",
      "wikipediaTitle": "Exact English Wikipedia article title for this attraction"
    }
  ]
}

Place names must be unique. Do not include URLs.`,
    },
  ]
}

async function askGroq(env, messages, signal) {
  const response = await fetch(GROQ_CHAT_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      Authorization: `Bearer ${env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: env.GROQ_MODEL || DEFAULT_GROQ_MODEL,
      messages,
      temperature: 0.4,
      max_tokens: 8000,
      response_format: { type: 'json_object' },
    }),
    signal,
  })

  if (response.status === 401 || response.status === 403) {
    throw new HttpError(502, 'AI Tour Guide rejected the configured API key.')
  }
  if (response.status === 429) {
    throw new HttpError(
      429,
      'AI Tour Guide rate limit reached. Try again shortly.',
    )
  }
  if (!response.ok) {
    const details = await response.text().catch(() => '')
    console.error(
      `Groq request failed with status ${response.status}: ${details.slice(0, 500)}`,
    )
    throw new HttpError(
      502,
      'AI Tour Guide could not generate places right now.',
    )
  }

  const completion = await response.json()
  const choice = completion?.choices?.[0]
  if (choice?.finish_reason === 'length') {
    throw new HttpError(
      502,
      'AI Tour Guide stopped before finishing. Try again with fewer places.',
    )
  }
  const content = choice?.message?.content
  if (typeof content !== 'string') {
    throw new HttpError(502, 'AI Tour Guide returned an empty response.')
  }
  try {
    const parsed = JSON.parse(content)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed
    }
  } catch {
    // Fall through to the shared error below.
  }
  throw new HttpError(
    502,
    'AI Tour Guide returned data that was not valid JSON.',
  )
}

function isPlaceArticleTitle(title, cityName) {
  const normalized = normalizeName(title)
  return (
    normalized !== normalizeName(cityName) &&
    !normalized.startsWith('list of ') &&
    !/^[a-z ]{2,20}:/.test(normalized)
  )
}

const THUMBNAIL_WIDTH = 960
const ORIGINAL_IMAGE_PATH =
  /^(\/wikipedia\/[a-z-]+)\/([0-9a-f]\/[0-9a-f]{2})\/([^/]+\.(?:jpe?g|png|webp))$/i

// Originals can be several MB. Wikimedia serves fixed-width thumbnails, so
// store a 960px copy when the original is at least that wide.
function toThumbnailUrl(source, originalWidth) {
  if (typeof source !== 'string' || !(originalWidth >= THUMBNAIL_WIDTH)) {
    return source
  }
  try {
    const url = new URL(source)
    const match = ORIGINAL_IMAGE_PATH.exec(url.pathname)
    if (url.hostname !== 'upload.wikimedia.org' || !match) return source
    const [, project, hash, file] = match
    url.pathname = `${project}/thumb/${hash}/${file}/${THUMBNAIL_WIDTH}px-${file}`
    return url.href
  } catch {
    return source
  }
}

async function findWikipediaImage(title, signal, { rejectTitle } = {}) {
  if (typeof title !== 'string' || !title.trim()) return ''
  if (rejectTitle?.(title)) return ''
  try {
    const slug = encodeURIComponent(title.trim().replace(/\s+/g, '_'))
    const response = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`,
      {
        headers: {
          accept: 'application/json',
          'user-agent': 'TourTracker/1.0 (admin guide generator)',
        },
        signal,
      },
    )
    if (!response.ok) return ''
    const summary = await response.json()
    if (summary?.type !== 'standard') return ''

    const original = summary.originalimage
    const image = original?.source
      ? toThumbnailUrl(original.source, original.width)
      : summary.thumbnail?.source
    if (typeof image !== 'string') return ''
    const url = new URL(image)
    return url.protocol === 'https:' && url.hostname === 'upload.wikimedia.org'
      ? url.href
      : ''
  } catch (error) {
    if (signal.aborted) throw error
    return ''
  }
}

const MAX_GALLERY_IMAGES = 4
const MIN_GALLERY_WIDTH = 640
const GALLERY_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const NON_PHOTO_FILE =
  /(?<![a-z])(flag|coat[ _]of[ _]arms|logo|icon|symbol|locator|location|map|plan|diagram|chart|signature|pictogram|seal)(?![a-z])|commons-|wikidata|stub/i

function imageFileKey(source) {
  try {
    const segments = new URL(source).pathname.split('/').filter(Boolean)
    const isThumbnail = segments.includes('thumb')
    const file = isThumbnail ? segments.at(-2) : segments.at(-1)
    return decodeURIComponent(file ?? '')
      .replace(/ /g, '_')
      .toLowerCase()
  } catch {
    return ''
  }
}

// Finds extra photos from the same Wikipedia article, skipping icons, flags,
// maps, small files, and the main photo.
async function findGalleryImages(title, mainImageUrl, signal) {
  if (typeof title !== 'string' || !title.trim()) return []
  try {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      redirects: '1',
      generator: 'images',
      gimlimit: '40',
      titles: title.trim(),
      prop: 'imageinfo',
      iiprop: 'url|mime|size',
      iiurlwidth: String(THUMBNAIL_WIDTH),
    })
    const response = await fetch(
      `https://en.wikipedia.org/w/api.php?${params}`,
      {
        headers: {
          accept: 'application/json',
          'user-agent': 'TourTracker/1.0 (admin guide generator)',
        },
        signal,
      },
    )
    if (!response.ok) return []
    const pages = (await response.json())?.query?.pages
    if (!Array.isArray(pages)) return []

    const mainKey = imageFileKey(mainImageUrl)
    const seen = new Set([mainKey])
    const urls = []
    for (const page of [...pages].sort((a, b) => a.index - b.index)) {
      const info = page?.imageinfo?.[0]
      if (!info || !GALLERY_MIME_TYPES.has(info.mime)) continue
      if (
        info.width < MIN_GALLERY_WIDTH ||
        info.height < MIN_GALLERY_WIDTH / 2
      ) {
        continue
      }
      if (info.width / info.height > 3) continue
      if (typeof page.title !== 'string' || NON_PHOTO_FILE.test(page.title)) {
        continue
      }
      const source = info.thumburl || info.url
      const url = new URL(source)
      if (
        url.protocol !== 'https:' ||
        url.hostname !== 'upload.wikimedia.org'
      ) {
        continue
      }
      const key = imageFileKey(url.href)
      if (!key || seen.has(key)) continue
      seen.add(key)
      urls.push(url.href)
      if (urls.length === MAX_GALLERY_IMAGES) break
    }
    return urls
  } catch (error) {
    if (signal.aborted) throw error
    return []
  }
}

async function buildPlaces(candidates, request, signal) {
  const seen = new Set(request.existingPlaceNames.map(normalizeName))
  const unique = []
  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object') continue
    const name = readText(candidate.name, 200)
    const description = readText(candidate.description, 500)
    if (!name || !description) continue
    const key = normalizeName(name)
    if (seen.has(key)) continue
    seen.add(key)
    unique.push({
      name,
      description,
      longDescription: readText(candidate.longDescription, 2000),
      wikipediaTitle: candidate.wikipediaTitle,
    })
  }

  const images = await Promise.all(
    unique.map((place) =>
      findWikipediaImage(place.wikipediaTitle, signal, {
        rejectTitle: (title) => !isPlaceArticleTitle(title, request.cityName),
      }),
    ),
  )
  const selected = unique
    .flatMap((place, index) =>
      images[index] ? [{ ...place, imageUrl: images[index] }] : [],
    )
    .slice(0, request.count)

  const galleries = await Promise.all(
    selected.map((place) =>
      findGalleryImages(place.wikipediaTitle, place.imageUrl, signal),
    ),
  )
  return selected.map((place, index) => ({
    name: place.name,
    description: place.description,
    longDescription: place.longDescription,
    imageUrl: place.imageUrl,
    galleryImageUrls: galleries[index],
    order: index + 1,
  }))
}

export async function onRequestPost(context) {
  const { request, env } = context
  const signal = AbortSignal.any([
    request.signal,
    AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  ])

  try {
    await requireAdmin(request, env, signal)
    if (!env.GROQ_API_KEY) {
      throw new HttpError(503, 'GROQ_API_KEY is not configured.')
    }
    const guideRequest = readRequest(await request.json().catch(() => null))

    const candidateCount = Math.min(
      Math.ceil(guideRequest.count * 1.4),
      MAX_CANDIDATES,
    )
    const generated = await askGroq(
      env,
      buildMessages({ ...guideRequest, candidateCount }),
      signal,
    )
    if (!Array.isArray(generated.places)) {
      throw new HttpError(502, 'AI Tour Guide did not return a places list.')
    }

    const places = await buildPlaces(generated.places, guideRequest, signal)
    if (places.length === 0) {
      throw new HttpError(
        502,
        'No new places with a verifiable image were found. Try again.',
      )
    }

    if (guideRequest.mode === 'places') return jsonResponse({ places })

    // The model's article title can be slightly off, so fall back to the city
    // name itself, then to the first landmark photo.
    let cityImageUrl = ''
    for (const title of [generated.cityWikipediaTitle, guideRequest.cityName]) {
      cityImageUrl = await findWikipediaImage(title, signal)
      if (cityImageUrl) break
    }
    return jsonResponse({
      city: {
        name: guideRequest.cityName,
        description: readText(generated.cityDescription, 1000),
        imageUrl: cityImageUrl || places[0].imageUrl,
      },
      places,
    })
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonResponse({ error: error.message }, error.status)
    }
    if (error instanceof Error && error.name === 'TimeoutError') {
      return jsonResponse({ error: 'Generation timed out. Try again.' }, 504)
    }
    console.error('Unexpected generation failure:', error)
    return jsonResponse({ error: 'Generation failed. Try again.' }, 502)
  }
}
