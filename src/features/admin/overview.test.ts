import { describe, expect, it } from 'vitest'
import {
  displayNameFor,
  greetingFor,
  summarizeCatalog,
  timeAgo,
} from '@/features/admin/overview'

const cities = [
  { id: 'a', name: 'Dresden' },
  { id: 'b', name: 'Prague' },
  { id: 'c', name: 'Empty' },
]

describe('summarizeCatalog', () => {
  it('counts places, gaps, and per-city completeness', () => {
    const summary = summarizeCatalog(cities, [
      { city_id: 'a', image_url: 'https://x/1.jpg', long_description: 'Full' },
      { city_id: 'a', image_url: '', long_description: '' },
      { city_id: 'b', image_url: 'https://x/2.jpg', long_description: ' ' },
      {
        city_id: 'unknown',
        image_url: 'https://x/3.jpg',
        long_description: 'x',
      },
    ])

    expect(summary.cityCount).toBe(3)
    expect(summary.placeCount).toBe(3)
    expect(summary.placesMissingImage).toBe(1)
    expect(summary.placesMissingDetails).toBe(2)
    expect(summary.byCity.a.percent).toBe(50)
    expect(summary.byCity.b).toMatchObject({ placeCount: 1, percent: 50 })
    expect(summary.completeness).toBe(50)
    expect(summary.emptyCityIds).toEqual(['c'])
  })

  it('handles an empty catalog without dividing by zero', () => {
    expect(summarizeCatalog([], [])).toMatchObject({
      cityCount: 0,
      placeCount: 0,
      completeness: 0,
      emptyCityIds: [],
    })
  })
})

describe('admin overview labels', () => {
  it('greets by time of day', () => {
    expect(greetingFor(new Date(2026, 0, 1, 3))).toBe('Still up')
    expect(greetingFor(new Date(2026, 0, 1, 9))).toBe('Good morning')
    expect(greetingFor(new Date(2026, 0, 1, 14))).toBe('Good afternoon')
    expect(greetingFor(new Date(2026, 0, 1, 20))).toBe('Good evening')
  })

  it('uses a first name from metadata or the email', () => {
    expect(
      displayNameFor({
        email: 'a@b.c',
        user_metadata: { full_name: 'ada lovelace' },
      }),
    ).toBe('Ada')
    expect(displayNameFor({ email: 'grace.hopper@example.com' })).toBe('Grace')
    expect(displayNameFor({})).toBe('there')
  })

  it('formats elapsed time', () => {
    const now = new Date('2026-12-17T12:00:00Z')
    expect(timeAgo('2026-12-17T11:59:40Z', now)).toBe('just now')
    expect(timeAgo('2026-12-17T11:00:00Z', now)).toBe('1 hour ago')
    expect(timeAgo('2026-12-14T12:00:00Z', now)).toBe('3 days ago')
  })
})
