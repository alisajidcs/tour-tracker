import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }))

vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession } } }))

import {
  generateCityGuide,
  generatePlaces,
  MAX_GENERATED_PLACES,
  validateGeneratedCount,
} from '@/features/admin/generateGuide'

const input = { cityName: 'Dresden', cityDescription: '', count: 3 }

function place(name: string, order = 1) {
  return {
    name,
    description: `${name} description.`,
    imageUrl: `https://upload.wikimedia.org/${name}.jpg`,
    longDescription: '',
    galleryImageUrls: [],
    order,
  }
}

function stubGenerator(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => Response.json(body, { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  getSession.mockResolvedValue({
    data: { session: { access_token: 'admin-token' } },
    error: null,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe('generated place count validation', () => {
  it('accepts whole numbers within the supported range', () => {
    expect(validateGeneratedCount(1)).toBeNull()
    expect(validateGeneratedCount(MAX_GENERATED_PLACES)).toBeNull()
  })

  it('rejects empty, fractional, and out-of-range values', () => {
    for (const count of [0, -1, 1.5, Number.NaN, MAX_GENERATED_PLACES + 1]) {
      expect(validateGeneratedCount(count)).toContain('whole number')
    }
  })
})

describe('generatePlaces', () => {
  it('sends the session token and existing names to the function', async () => {
    const fetchMock = stubGenerator({ places: [place('Zwinger')] })
    await generatePlaces(input, ['Frauenkirche'])

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe('/api/admin/generate-guide')
    expect(init.headers).toMatchObject({ Authorization: 'Bearer admin-token' })
    expect(JSON.parse(init.body as string)).toEqual({
      ...input,
      mode: 'places',
      existingPlaceNames: ['Frauenkirche'],
    })
  })

  it('drops names that already exist and renumbers the rest', async () => {
    stubGenerator({
      places: [
        place('Frauenkirche', 1),
        place('Zwinger', 2),
        place('Semper', 3),
      ],
    })
    const { places } = await generatePlaces(input, [' frauenkirche '])
    expect(places.map(({ name, order }) => [name, order])).toEqual([
      ['Zwinger', 1],
      ['Semper', 2],
    ])
  })

  it('fails when every suggestion already exists', async () => {
    stubGenerator({ places: [place('Frauenkirche')] })
    await expect(generatePlaces(input, ['Frauenkirche'])).rejects.toThrow(
      'already exist',
    )
  })

  it('rejects malformed generator output instead of importing it', async () => {
    stubGenerator({
      places: [
        { ...place('Zwinger'), imageUrl: 'http://insecure.example/a.jpg' },
      ],
    })
    await expect(generatePlaces(input, [])).rejects.toThrow(
      'generated places were rejected',
    )
  })

  it('surfaces function errors and requires a signed-in session', async () => {
    stubGenerator({ error: 'Administrator access is required.' }, 403)
    await expect(generatePlaces(input, [])).rejects.toThrow(
      'Administrator access is required.',
    )

    getSession.mockResolvedValue({ data: { session: null }, error: null })
    const fetchMock = stubGenerator({ places: [] })
    await expect(generatePlaces(input, [])).rejects.toThrow('Sign in')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('explains when the function is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html></html>', { status: 404 })),
    )
    await expect(generatePlaces(input, [])).rejects.toThrow('unavailable')
  })
})

describe('generateCityGuide', () => {
  it('validates the generated city and places', async () => {
    stubGenerator({
      city: {
        name: 'Dresden',
        description: 'A riverside city.',
        imageUrl: 'https://upload.wikimedia.org/Dresden.jpg',
      },
      places: [place('Zwinger')],
    })
    const { guide } = await generateCityGuide(input)
    expect(guide.city.name).toBe('Dresden')
    expect(guide.places).toHaveLength(1)
  })

  it('rejects a guide without a city', async () => {
    stubGenerator({ places: [place('Zwinger')] })
    await expect(generateCityGuide(input)).rejects.toThrow(
      'generated guide was rejected',
    )
  })
})
