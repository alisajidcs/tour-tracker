import { supabase } from '@/lib/supabase'
import {
  validateAttractionImport,
  validateCityGuideImport,
} from '@/features/admin/importValidation'

const GENERATE_GUIDE_PATH = '/api/admin/generate-guide'

export const MAX_GENERATED_PLACES = 20

type GenerateInput = {
  cityName: string
  cityDescription: string
  count: number
}

type GeneratorResponse = {
  city?: unknown
  places?: unknown
}

export function validateGeneratedCount(count: number) {
  return Number.isInteger(count) && count >= 1 && count <= MAX_GENERATED_PLACES
    ? null
    : `Choose a whole number from 1 to ${MAX_GENERATED_PLACES}.`
}

async function requestGeneratedGuide(
  body: GenerateInput & {
    mode: 'places' | 'city'
    existingPlaceNames: readonly string[]
  },
): Promise<GeneratorResponse> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.auth.getSession()
  const accessToken = data.session?.access_token
  if (error || !accessToken) throw new Error('Sign in to use the generator.')

  let response: Response
  try {
    response = await fetch(GENERATE_GUIDE_PATH, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error(
      'The generator could not be reached. Check your connection.',
    )
  }

  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload
        ? payload.error
        : null
    throw new Error(
      typeof message === 'string'
        ? message
        : 'The generator is unavailable. It runs as a Cloudflare Pages Function.',
    )
  }
  if (!payload || typeof payload !== 'object') {
    throw new Error('The generator returned an unexpected response.')
  }
  return payload as GeneratorResponse
}

export async function generatePlaces(
  input: GenerateInput,
  existingPlaceNames: readonly string[],
) {
  const response = await requestGeneratedGuide({
    ...input,
    mode: 'places',
    existingPlaceNames,
  })
  const result = validateAttractionImport(
    JSON.stringify({ places: response.places }),
    [],
  )
  if (!result.places) {
    throw new Error(`The generated places were rejected: ${result.error}`)
  }

  // The function only sees a capped list of existing names, so drop any
  // remaining collisions here rather than letting one reject the whole batch.
  const existing = new Set(
    existingPlaceNames.map((name) => name.trim().toLowerCase()),
  )
  const places = result.places
    .filter((place) => !existing.has(place.name.toLowerCase()))
    .map((place, index) => ({ ...place, order: index + 1 }))
  if (places.length === 0) {
    throw new Error(
      'AI Tour Guide only suggested places that already exist. Try again.',
    )
  }
  return { places }
}

export async function generateCityGuide(input: GenerateInput) {
  const response = await requestGeneratedGuide({
    ...input,
    mode: 'city',
    existingPlaceNames: [],
  })
  const result = validateCityGuideImport(
    JSON.stringify({ city: response.city, places: response.places }),
  )
  if (!result.guide) {
    throw new Error(`The generated guide was rejected: ${result.error}`)
  }
  return { guide: result.guide }
}
