import { afterEach, describe, expect, it, vi } from 'vitest'
import { onRequestPost } from './generate-guide.js'

const env = {
  GROQ_API_KEY: 'groq-secret',
  VITE_SUPABASE_URL: 'https://database.example',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'public-key',
}

function createContext(body, { token = 'user-token', envOverrides = {} } = {}) {
  const headers = { 'content-type': 'application/json' }
  if (token) headers.authorization = `Bearer ${token}`
  return {
    request: new Request('https://tour.example/api/admin/generate-guide', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    }),
    env: { ...env, ...envOverrides },
  }
}

const groqPlaces = {
  cityDescription: 'A riverside city.',
  cityWikipediaTitle: 'Dresden',
  places: [
    {
      name: 'Frauenkirche',
      description: 'A Baroque church.',
      longDescription: 'Rebuilt after the war.',
      wikipediaTitle: 'Dresden Frauenkirche',
    },
    {
      name: 'Zwinger',
      description: 'A palace complex.',
      longDescription: '',
      wikipediaTitle: 'Zwinger (Dresden)',
    },
    {
      name: 'Hidden Gem',
      description: 'Has no image.',
      longDescription: '',
      wikipediaTitle: 'Missing page',
    },
    {
      name: 'frauenkirche',
      description: 'Duplicate of the first place.',
      longDescription: '',
      wikipediaTitle: 'Dresden Frauenkirche',
    },
    {
      name: 'Old Town Hall',
      description: 'Already in the catalog.',
      longDescription: '',
      wikipediaTitle: 'Old Town Hall',
    },
  ],
}

function stubFetch({
  isAdmin = true,
  adminStatus = 200,
  groqChoice,
  places,
  imageFor,
  galleryFor,
} = {}) {
  const fetchMock = vi.fn(async (input) => {
    const url = String(input)
    if (url.startsWith('https://database.example/rest/v1/admin_users')) {
      return Response.json(isAdmin ? [{ user_id: 'admin-1' }] : [], {
        status: adminStatus,
      })
    }
    if (url.startsWith('https://api.groq.com/')) {
      return Response.json({
        choices: [
          groqChoice ?? {
            message: {
              content: JSON.stringify(
                places ? { ...groqPlaces, places } : groqPlaces,
              ),
            },
          },
        ],
      })
    }
    if (url.includes('wikipedia.org/w/api.php')) {
      const title = new URL(url).searchParams.get('titles')
      return Response.json({ query: { pages: galleryFor?.(title) ?? [] } })
    }
    if (url.includes('wikipedia.org')) {
      if (url.includes('Missing_page')) return new Response('', { status: 404 })
      const title = decodeURIComponent(url.split('/summary/')[1])
      return Response.json({
        type: title.includes('Disambiguation') ? 'disambiguation' : 'standard',
        originalimage: imageFor?.(title) ?? {
          source: `https://upload.wikimedia.org/${title}.jpg`,
          width: 1200,
        },
      })
    }
    throw new Error(`Unexpected request: ${url}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('generate guide function', () => {
  it('returns new places with verified images, skipping duplicates and imageless places', async () => {
    stubFetch()
    const response = await onRequestPost(
      createContext({
        mode: 'places',
        cityName: 'Dresden',
        count: 10,
        existingPlaceNames: ['Old Town Hall'],
      }),
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      places: [
        {
          name: 'Frauenkirche',
          description: 'A Baroque church.',
          longDescription: 'Rebuilt after the war.',
          imageUrl: 'https://upload.wikimedia.org/Dresden_Frauenkirche.jpg',
          galleryImageUrls: [],
          order: 1,
        },
        {
          name: 'Zwinger',
          description: 'A palace complex.',
          longDescription: '',
          imageUrl: 'https://upload.wikimedia.org/Zwinger_(Dresden).jpg',
          galleryImageUrls: [],
          order: 2,
        },
      ],
    })
  })

  it('stores a 960px thumbnail for large Wikimedia originals and keeps small ones', async () => {
    const base = 'https://upload.wikimedia.org/wikipedia/commons'
    stubFetch({
      imageFor: (title) =>
        title.startsWith('Dresden_Frauenkirche')
          ? { source: `${base}/a/ab/Frauenkirche.jpg`, width: 4000 }
          : { source: `${base}/c/cd/Zwinger.jpg`, width: 640 },
    })
    const response = await onRequestPost(
      createContext({ mode: 'places', cityName: 'Dresden', count: 10 }),
    )
    const { places } = await response.json()

    expect(places[0].imageUrl).toBe(
      `${base}/thumb/a/ab/Frauenkirche.jpg/960px-Frauenkirche.jpg`,
    )
    expect(places[1].imageUrl).toBe(`${base}/c/cd/Zwinger.jpg`)
  })

  it('adds extra photos from the article, skipping the main photo, icons, maps and small files', async () => {
    const base = 'https://upload.wikimedia.org/wikipedia/commons'
    const page = (index, file, overrides = {}) => ({
      index,
      title: `File:${file}`,
      imageinfo: [
        {
          mime: 'image/jpeg',
          width: 3000,
          height: 2000,
          url: `${base}/a/ab/${file}`,
          thumburl: `${base}/thumb/a/ab/${file}/960px-${file}`,
          ...overrides,
        },
      ],
    })
    stubFetch({
      places: [groqPlaces.places[0]],
      galleryFor: () => [
        page(4, 'Night_view.jpg'),
        page(1, 'Dresden_Frauenkirche.jpg'),
        page(2, 'Interior_dome.jpg'),
        page(3, 'Dresden_map.jpg'),
        page(5, 'Tiny.jpg', { width: 200, height: 150 }),
        page(6, 'Logo.svg', { mime: 'image/svg+xml' }),
        page(7, 'Interior_dome.jpg'),
      ],
    })
    const response = await onRequestPost(
      createContext({ mode: 'places', cityName: 'Dresden', count: 1 }),
    )
    const { places } = await response.json()

    expect(places[0].galleryImageUrls).toEqual([
      `${base}/thumb/a/ab/Interior_dome.jpg/960px-Interior_dome.jpg`,
      `${base}/thumb/a/ab/Night_view.jpg/960px-Night_view.jpg`,
    ])
  })

  it('keeps a place without extra photos when the gallery lookup fails', async () => {
    const fetchMock = stubFetch({ places: [groqPlaces.places[0]] })
    const original = fetchMock.getMockImplementation()
    fetchMock.mockImplementation(async (input, init) =>
      String(input).includes('/w/api.php')
        ? new Response('', { status: 500 })
        : original(input, init),
    )
    const response = await onRequestPost(
      createContext({ mode: 'places', cityName: 'Dresden', count: 1 }),
    )
    const { places } = await response.json()

    expect(response.status).toBe(200)
    expect(places[0].galleryImageUrls).toEqual([])
  })

  it('limits the result to the requested count', async () => {
    stubFetch()
    const response = await onRequestPost(
      createContext({ mode: 'places', cityName: 'Dresden', count: 1 }),
    )
    const body = await response.json()
    expect(body.places).toHaveLength(1)
  })

  it('returns a city with its places in city mode', async () => {
    stubFetch()
    const response = await onRequestPost(
      createContext({ mode: 'city', cityName: 'Dresden', count: 5 }),
    )
    const body = await response.json()
    expect(body.city).toEqual({
      name: 'Dresden',
      description: 'A riverside city.',
      imageUrl: 'https://upload.wikimedia.org/Dresden.jpg',
    })
    expect(body.places.length).toBeGreaterThan(0)
  })

  it('finds the city image from the city name when the suggested article title is wrong', async () => {
    stubFetch({
      groqChoice: {
        message: {
          content: JSON.stringify({
            ...groqPlaces,
            cityWikipediaTitle: 'Missing page',
          }),
        },
      },
    })
    const response = await onRequestPost(
      createContext({ mode: 'city', cityName: 'Dresden', count: 5 }),
    )
    const body = await response.json()
    expect(body.city.imageUrl).toBe('https://upload.wikimedia.org/Dresden.jpg')
  })

  it('falls back to the first place photo when no city article image exists', async () => {
    stubFetch({
      groqChoice: {
        message: {
          content: JSON.stringify({
            ...groqPlaces,
            cityWikipediaTitle: 'Missing page',
          }),
        },
      },
    })
    const response = await onRequestPost(
      createContext({ mode: 'city', cityName: 'Missing page', count: 5 }),
    )
    const body = await response.json()
    expect(body.city.imageUrl).toBe(body.places[0].imageUrl)
    expect(body.city.imageUrl).not.toBe('')
  })

  it('sends the Groq key only to Groq and never in the response', async () => {
    const fetchMock = stubFetch()
    const response = await onRequestPost(
      createContext({ mode: 'places', cityName: 'Dresden', count: 2 }),
    )
    expect(await response.text()).not.toContain('groq-secret')
    for (const [input, init] of fetchMock.mock.calls) {
      const sentKey = JSON.stringify(init?.headers ?? {}).includes(
        'groq-secret',
      )
      expect(sentKey).toBe(String(input).startsWith('https://api.groq.com/'))
    }
  })

  it('only accepts standard place articles, not the city page, lists, or disambiguation pages', async () => {
    stubFetch({
      places: [
        {
          name: 'The city itself',
          description: 'Not a place.',
          wikipediaTitle: 'Dresden',
        },
        {
          name: 'Lists',
          description: 'Not a place.',
          wikipediaTitle: 'List of buildings in Dresden',
        },
        {
          name: 'Ambiguous',
          description: 'Many meanings.',
          wikipediaTitle: 'Disambiguation example',
        },
        {
          name: 'Semperoper',
          description: 'An opera house.',
          wikipediaTitle: 'Semperoper',
        },
      ],
    })
    const response = await onRequestPost(
      createContext({ mode: 'places', cityName: 'Dresden', count: 10 }),
    )
    const body = await response.json()
    expect(body.places.map((place) => place.name)).toEqual(['Semperoper'])
  })

  it('reports truncated Groq output clearly', async () => {
    stubFetch({
      groqChoice: { finish_reason: 'length', message: { content: '{"pla' } },
    })
    const response = await onRequestPost(
      createContext({ mode: 'places', cityName: 'Dresden', count: 20 }),
    )
    expect(response.status).toBe(502)
    expect((await response.json()).error).toContain('fewer places')
  })

  it('checks the token before reporting configuration or validating the body', async () => {
    const fetchMock = stubFetch()
    const response = await onRequestPost(
      createContext(
        { mode: 'invalid' },
        { token: null, envOverrides: { GROQ_API_KEY: '' } },
      ),
    )
    expect(response.status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects callers without a token before contacting Groq', async () => {
    const fetchMock = stubFetch()
    const response = await onRequestPost(
      createContext(
        { mode: 'places', cityName: 'Dresden', count: 2 },
        { token: null },
      ),
    )
    expect(response.status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects signed-in users who are not administrators', async () => {
    const fetchMock = stubFetch({ isAdmin: false })
    const response = await onRequestPost(
      createContext({ mode: 'places', cityName: 'Dresden', count: 2 }),
    )
    expect(response.status).toBe(403)
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).startsWith('https://api.groq.com/'),
      ),
    ).toBe(false)
  })

  it('rejects expired sessions', async () => {
    stubFetch({ adminStatus: 401 })
    const response = await onRequestPost(
      createContext({ mode: 'places', cityName: 'Dresden', count: 2 }),
    )
    expect(response.status).toBe(401)
  })

  it('validates the request body', async () => {
    stubFetch()
    for (const body of [
      { mode: 'other', cityName: 'Dresden', count: 2 },
      { mode: 'places', cityName: '  ', count: 2 },
      { mode: 'places', cityName: 'Dresden', count: 0 },
      { mode: 'places', cityName: 'Dresden', count: 21 },
      { mode: 'places', cityName: 'Dresden', count: 2.5 },
    ]) {
      const response = await onRequestPost(createContext(body))
      expect(response.status).toBe(400)
    }
  })

  it('reports a missing Groq key', async () => {
    stubFetch()
    const response = await onRequestPost(
      createContext(
        { mode: 'places', cityName: 'Dresden', count: 2 },
        { envOverrides: { GROQ_API_KEY: '' } },
      ),
    )
    expect(response.status).toBe(503)
  })

  it('maps Groq rate limiting to a retryable error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input) =>
        String(input).includes('admin_users')
          ? Response.json([{ user_id: 'admin-1' }])
          : new Response('', { status: 429 }),
      ),
    )
    const response = await onRequestPost(
      createContext({ mode: 'places', cityName: 'Dresden', count: 2 }),
    )
    expect(response.status).toBe(429)
  })
})
