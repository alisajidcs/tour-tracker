import { describe, expect, it } from 'vitest'
import { IMAGE_WIDTHS, resizedImageUrl } from './imageUrl'

const original =
  'https://upload.wikimedia.org/wikipedia/commons/a/ab/Frauenkirche_Dresden.jpg'

describe('resizedImageUrl', () => {
  it('turns a Wikimedia original into a thumbnail of the requested width', () => {
    expect(resizedImageUrl(original, IMAGE_WIDTHS.card)).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Frauenkirche_Dresden.jpg/960px-Frauenkirche_Dresden.jpg',
    )
  })

  it('shrinks a larger thumbnail but never enlarges a smaller one', () => {
    const large =
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Frauenkirche_Dresden.jpg/1920px-Frauenkirche_Dresden.jpg'
    expect(resizedImageUrl(large, IMAGE_WIDTHS.thumb)).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Frauenkirche_Dresden.jpg/250px-Frauenkirche_Dresden.jpg',
    )
    const small =
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Frauenkirche_Dresden.jpg/320px-Frauenkirche_Dresden.jpg'
    expect(resizedImageUrl(small, IMAGE_WIDTHS.card)).toBe(small)
  })

  it('works for other Wikimedia projects such as en.wikipedia', () => {
    expect(
      resizedImageUrl(
        'https://upload.wikimedia.org/wikipedia/en/3/3f/Poster.png',
        IMAGE_WIDTHS.card,
      ),
    ).toBe(
      'https://upload.wikimedia.org/wikipedia/en/thumb/3/3f/Poster.png/960px-Poster.png',
    )
  })

  it('leaves other hosts, vector files, and invalid values untouched', () => {
    expect(resizedImageUrl('https://example.com/photo.jpg', 960)).toBe(
      'https://example.com/photo.jpg',
    )
    const svg = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Map.svg'
    expect(resizedImageUrl(svg, 960)).toBe(svg)
    expect(resizedImageUrl('not a url', 960)).toBe('not a url')
    expect(resizedImageUrl('', 960)).toBe('')
  })
})
