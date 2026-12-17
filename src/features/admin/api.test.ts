import { beforeEach, describe, expect, it, vi } from 'vitest'

const { rangeMock } = vi.hoisted(() => ({ rangeMock: vi.fn() }))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => ({ range: rangeMock }) }),
    }),
  },
}))

import {
  fetchCatalogPlaces,
  validateCatalogName,
  validateImageUrl,
  validateSortOrder,
} from './api'

describe('catalog form validation', () => {
  it('rejects blank names after trimming whitespace', () => {
    expect(validateCatalogName('   ')).toBe('Enter a name before saving.')
    expect(validateCatalogName('Dresden')).toBeNull()
  })

  it('allows empty image URLs and requires valid HTTPS URLs when provided', () => {
    expect(validateImageUrl('')).toBeNull()
    expect(validateImageUrl('https://example.com/image.jpg')).toBeNull()
    expect(validateImageUrl('http://example.com/image.jpg')).toContain('HTTPS')
    expect(validateImageUrl('not a url')).toContain('valid HTTPS')
  })

  it('requires attraction order to be a positive integer', () => {
    expect(validateSortOrder(1)).toBeNull()
    expect(validateSortOrder(0)).toContain('positive whole number')
    expect(validateSortOrder(1.5)).toContain('positive whole number')
  })
})

describe('fetchCatalogPlaces', () => {
  beforeEach(() => rangeMock.mockReset())

  const place = { city_id: 'city-1', image_url: '', long_description: '' }

  it('reads every page of places, not just the first', async () => {
    rangeMock
      .mockResolvedValueOnce({
        data: Array.from({ length: 1000 }, () => place),
        error: null,
      })
      .mockResolvedValueOnce({ data: [place, place], error: null })

    const places = await fetchCatalogPlaces()

    expect(places).toHaveLength(1002)
    expect(rangeMock).toHaveBeenNthCalledWith(1, 0, 999)
    expect(rangeMock).toHaveBeenNthCalledWith(2, 1000, 1999)
  })

  it('surfaces a database error', async () => {
    rangeMock.mockResolvedValueOnce({
      data: null,
      error: new Error('permission denied'),
    })

    await expect(fetchCatalogPlaces()).rejects.toThrow('permission denied')
  })
})
