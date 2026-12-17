import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Dialog } from '@/components/ui/dialog'
import { validatePlaceEdit } from '@/features/admin/placeEditValidation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  AlertTriangle,
  Braces,
  ClipboardCopy,
  ListPlus,
  MapPinned,
  Plus,
  Sparkles,
  Upload,
} from 'lucide-react'
import { ErrorState } from '@/components/shared/QueryState'
import { Button } from '@/components/ui/button'
import {
  createAttraction,
  createCity,
  createCityFromRequest,
  createCityWithAttractions,
  deleteAttraction,
  deleteCity,
  fetchCatalogPlaces,
  fetchPendingCityRequests,
  importAttractions,
  reorderAttractions,
  updateAttraction,
  updateCity,
  validateCatalogName,
  validateImageUrl,
  validateSortOrder,
  type AttractionInput,
  type CityInput,
} from '@/features/admin/api'
import {
  validateAttractionImport,
  validateCityGuideImport,
} from '@/features/admin/importValidation'
import {
  buildAttractionImportPrompt,
  buildCityGuideImportPrompt,
} from '@/features/admin/importPrompt'
import {
  generateCityGuide,
  generatePlaces,
  validateGeneratedCount,
} from '@/features/admin/generateGuide'
import { summarizeCatalog } from '@/features/admin/overview'
import { fetchAttractions, fetchCities } from '@/features/cities/api'
import type { Database } from '@/types/database'
import { AdminPageFrame } from '@/features/admin/components/AdminPageFrame'
import { CityGrid } from '@/features/admin/components/CityGrid'
import {
  GenerationProgress,
  GroqGenerator,
} from '@/features/admin/components/GroqStudio'
import { PlaceList } from '@/features/admin/components/PlaceList'
import { RequestList } from '@/features/admin/components/RequestList'
import {
  CompletionRing,
  EmptyPanel,
  Field,
  FormError,
  ImageThumb,
  SegmentedControl,
  Skeleton,
  TextArea,
  TextInput,
  Toast,
} from '@/features/admin/components/ui'

type City = Database['public']['Tables']['cities']['Row']
type Attraction = Database['public']['Tables']['attractions']['Row']
type DeleteTarget =
  | { type: 'city'; id: string; name: string }
  | { type: 'attraction'; id: string; name: string }
type ImportTab = 'generate' | 'json'

const emptyCity: CityInput = { name: '', description: '', image_url: '' }
const emptyAttractionDraft = {
  name: '',
  description: '',
  image_url: '',
  long_description: '',
  gallery_image_urls: '',
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'The change could not be saved.'
}

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`
}

export function AdminCatalog() {
  const queryClient = useQueryClient()
  const citiesQuery = useQuery({ queryKey: ['cities'], queryFn: fetchCities })
  const cityRequestsQuery = useQuery({
    queryKey: ['city-requests', 'pending'],
    queryFn: fetchPendingCityRequests,
  })
  const catalogPlacesQuery = useQuery({
    queryKey: ['catalog-places'],
    queryFn: fetchCatalogPlaces,
  })
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedCityId = searchParams.get('city') ?? ''
  function setSelectedCityId(id: string) {
    setSearchParams(id ? { city: id } : {})
  }
  const adminSection = location.pathname.endsWith('/requests')
    ? 'requests'
    : location.pathname.endsWith('/places')
      ? 'places'
      : 'cities'
  const selectedCity = citiesQuery.data?.find(
    (city) => city.id === selectedCityId,
  )
  const activeCity = selectedCity ?? citiesQuery.data?.[0] ?? null
  const attractionsQuery = useQuery({
    queryKey: ['attractions', activeCity?.id],
    queryFn: () => fetchAttractions(activeCity!.id),
    enabled: Boolean(activeCity),
  })
  const [cityDraft, setCityDraft] = useState<CityInput>(emptyCity)
  const [pendingCityRequestId, setPendingCityRequestId] = useState<
    string | null
  >(null)
  const [editingCityId, setEditingCityId] = useState<string | null>(null)
  const [isCityFormOpen, setIsCityFormOpen] = useState(
    adminSection === 'cities' && searchParams.get('new') === '1',
  )
  const [cityValidationError, setCityValidationError] = useState<string | null>(
    null,
  )
  const [attractionDraft, setAttractionDraft] = useState(emptyAttractionDraft)
  const [editingAttractionId, setEditingAttractionId] = useState<string | null>(
    null,
  )
  const [isAttractionFormOpen, setIsAttractionFormOpen] = useState(false)
  const [isImportOpen, setIsImportOpen] = useState(false)
  const [importTab, setImportTab] = useState<ImportTab>('generate')
  const [attractionValidationError, setAttractionValidationError] = useState<
    string | null
  >(null)
  const [pendingDelete, setPendingDelete] = useState<DeleteTarget | null>(null)
  const [importDraft, setImportDraft] = useState('')
  const [importValidationError, setImportValidationError] = useState<
    string | null
  >(null)
  const [importSuccess, setImportSuccess] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(
    location.state?.notice ? String(location.state.notice) : null,
  )
  const [freshIds, setFreshIds] = useState<ReadonlySet<string>>(new Set())
  const [promptCopyStatus, setPromptCopyStatus] = useState('')
  const [cityGuideDraft, setCityGuideDraft] = useState('')
  const [cityGuideError, setCityGuideError] = useState<string | null>(null)
  const [cityGuideStatus, setCityGuideStatus] = useState('')
  const [jsonEdit, setJsonEdit] = useState<{ id: string; text: string } | null>(
    null,
  )
  const [jsonError, setJsonError] = useState<string | null>(null)
  const [generateCount, setGenerateCount] = useState('10')
  const [generateError, setGenerateError] = useState<string | null>(null)

  useEffect(() => {
    if (freshIds.size === 0) return
    const timer = window.setTimeout(() => setFreshIds(new Set()), 9000)
    return () => window.clearTimeout(timer)
  }, [freshIds])

  const saveCityMutation = useMutation({
    mutationFn: ({
      id,
      input,
      requestId,
    }: {
      id: string | null
      input: CityInput
      requestId: string | null
    }) =>
      id
        ? updateCity(id, input)
        : requestId
          ? createCityFromRequest(requestId, input)
          : createCity(input),
    onSuccess: async (city) => {
      navigate(`/admin/places?city=${city.id}`)
      setPendingCityRequestId(null)
      setCityDraft(emptyCity)
      setEditingCityId(null)
      setIsCityFormOpen(false)
      setCityValidationError(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cities'] }),
        queryClient.invalidateQueries({
          queryKey: ['city-requests', 'pending'],
        }),
      ])
    },
  })

  const saveAttractionMutation = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string | null
      input: AttractionInput
    }) => (id ? updateAttraction(id, input) : createAttraction(input)),
    onSuccess: async () => {
      setJsonEdit(null)
      setEditingAttractionId(null)
      setIsAttractionFormOpen(false)
      setAttractionDraft(emptyAttractionDraft)
      setAttractionValidationError(null)
      await queryClient.invalidateQueries({
        queryKey: ['attractions', activeCity?.id],
      })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (target: DeleteTarget) =>
      target.type === 'city'
        ? deleteCity(target.id)
        : deleteAttraction(target.id),
    onSuccess: async (_result, target) => {
      setPendingDelete(null)
      if (target.type === 'city' && target.id === activeCity?.id) {
        setSelectedCityId('')
        setEditingCityId(null)
        setCityDraft(emptyCity)
        setEditingAttractionId(null)
      }
      if (target.type === 'attraction' && target.id === editingAttractionId) {
        setEditingAttractionId(null)
        setAttractionDraft(emptyAttractionDraft)
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cities'] }),
        queryClient.invalidateQueries({
          queryKey: ['attractions', activeCity?.id],
        }),
      ])
    },
  })

  const reorderMutation = useMutation({
    mutationFn: ({ cityId, ids }: { cityId: string; ids: string[] }) =>
      reorderAttractions(cityId, ids),
    onMutate: async ({ cityId, ids }) => {
      await queryClient.cancelQueries({ queryKey: ['attractions', cityId] })
      const previous = queryClient.getQueryData<Attraction[]>([
        'attractions',
        cityId,
      ])
      if (previous) {
        const byId = new Map(previous.map((place) => [place.id, place]))
        queryClient.setQueryData<Attraction[]>(
          ['attractions', cityId],
          ids.flatMap((id, index) => {
            const place = byId.get(id)
            return place ? [{ ...place, sort_order: index + 1 }] : []
          }),
        )
      }
      return { previous }
    },
    onError: (_error, { cityId }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['attractions', cityId], context.previous)
      }
    },
    onSettled: (_data, _error, { cityId }) =>
      queryClient.invalidateQueries({ queryKey: ['attractions', cityId] }),
  })

  const importMutation = useMutation({
    mutationFn: ({
      cityId,
      places,
    }: {
      cityId: string
      cityName: string
      places: Parameters<typeof importAttractions>[1]
    }) => importAttractions(cityId, places),
    onSuccess: async (count, { cityId, cityName }) => {
      const before = queryClient.getQueryData<Attraction[]>([
        'attractions',
        cityId,
      ])
      setImportDraft('')
      setIsImportOpen(false)
      setImportValidationError(null)
      setImportSuccess(`Added ${pluralize(count, 'place')} to ${cityName}.`)
      await queryClient.invalidateQueries({
        queryKey: ['attractions', cityId],
      })
      if (before) {
        const known = new Set(before.map((place) => place.id))
        const after =
          queryClient.getQueryData<Attraction[]>(['attractions', cityId]) ?? []
        setFreshIds(
          new Set(
            after.filter((place) => !known.has(place.id)).map((p) => p.id),
          ),
        )
      }
    },
  })

  const createGuideMutation = useMutation({
    mutationFn: ({
      guide,
      requestId,
    }: {
      guide: Parameters<typeof createCityWithAttractions>[0]
      requestId: string | null
    }) => createCityWithAttractions(guide, requestId),
    onSuccess: async (cityId) => {
      navigate(`/admin/places?city=${cityId}`, {
        state: { notice: 'City guide created with its places.' },
      })
      setPendingCityRequestId(null)
      setCityDraft(emptyCity)
      setCityGuideDraft('')
      setCityGuideError(null)
      setCityGuideStatus('City guide created with its places.')
      setIsCityFormOpen(false)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cities'] }),
        queryClient.invalidateQueries({ queryKey: ['attractions', cityId] }),
        queryClient.invalidateQueries({
          queryKey: ['city-requests', 'pending'],
        }),
      ])
    },
  })

  const generatePlacesMutation = useMutation({
    mutationFn: ({
      city,
      count,
      existingNames,
    }: {
      city: City
      count: number
      existingNames: string[]
    }) =>
      generatePlaces(
        { cityName: city.name, cityDescription: city.description, count },
        existingNames,
      ),
    onSuccess: ({ places }, { city }) =>
      importMutation.mutate({
        cityId: city.id,
        cityName: city.name,
        places,
      }),
  })

  const generateCityGuideMutation = useMutation({
    mutationFn: (input: Parameters<typeof generateCityGuide>[0]) =>
      generateCityGuide(input),
    onSuccess: ({ guide }) =>
      createGuideMutation.mutate({
        guide: {
          ...guide,
          city: {
            ...guide.city,
            description: cityDraft.description.trim() || guide.city.description,
            imageUrl: cityDraft.image_url.trim() || guide.city.imageUrl,
          },
        },
        requestId: pendingCityRequestId,
      }),
  })

  const pendingCityRequests = cityRequestsQuery.data ?? []
  const frameProps = { pendingRequests: pendingCityRequests.length }

  if (citiesQuery.isPending) {
    return (
      <AdminPageFrame {...frameProps}>
        <div role="status" aria-label="Loading catalog" className="space-y-6">
          <Skeleton className="h-12 w-72" />
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-80 rounded-3xl" />
            ))}
          </div>
        </div>
      </AdminPageFrame>
    )
  }
  if (citiesQuery.isError) {
    return (
      <AdminPageFrame {...frameProps}>
        <ErrorState
          title="The catalog could not be loaded"
          message={citiesQuery.error.message}
          onRetry={() => void citiesQuery.refetch()}
        />
      </AdminPageFrame>
    )
  }

  const cities = citiesQuery.data
  const attractions = attractionsQuery.data ?? []
  const catalogSummary = catalogPlacesQuery.data
    ? summarizeCatalog(cities, catalogPlacesQuery.data)
    : null
  const activeHealth = activeCity
    ? summarizeCatalog([activeCity], attractions).byCity[activeCity.id]
    : null
  const importPrompt = activeCity
    ? buildAttractionImportPrompt(
        activeCity,
        attractions.map((item) => item.name),
      )
    : ''
  const cityGuidePrompt = buildCityGuideImportPrompt(cityDraft.name)
  const toastMessage = importSuccess ?? notice
  const isGeneratingPlaces =
    generatePlacesMutation.isPending ||
    (generatePlacesMutation.isSuccess && importMutation.isPending)
  const isGeneratingCity =
    generateCityGuideMutation.isPending ||
    (generateCityGuideMutation.isSuccess && createGuideMutation.isPending)
  const isCityBusy =
    saveCityMutation.isPending ||
    createGuideMutation.isPending ||
    generateCityGuideMutation.isPending

  async function copyText(
    text: string,
    setStatus: (message: string) => void,
    success: string,
  ) {
    try {
      if (!navigator.clipboard?.writeText) {
        setStatus(
          'Clipboard access is unavailable. Select and copy the prompt manually.',
        )
        return
      }
      await navigator.clipboard.writeText(text)
      setStatus(success)
    } catch {
      setStatus('Could not copy the prompt. Select and copy it manually.')
    }
  }

  function startCityEdit(city: City) {
    saveCityMutation.reset()
    createGuideMutation.reset()
    generateCityGuideMutation.reset()
    setGenerateError(null)
    setEditingCityId(city.id)
    setPendingCityRequestId(null)
    setCityDraft({
      name: city.name,
      description: city.description,
      image_url: city.image_url,
    })
    setCityValidationError(null)
    setIsCityFormOpen(true)
  }

  function startNewCity() {
    saveCityMutation.reset()
    createGuideMutation.reset()
    generateCityGuideMutation.reset()
    setGenerateError(null)
    setEditingCityId(null)
    setPendingCityRequestId(null)
    setCityDraft(emptyCity)
    setCityValidationError(null)
    setCityGuideDraft('')
    setCityGuideError(null)
    setCityGuideStatus('')
    setIsCityFormOpen(true)
  }

  function startCityRequest(requestId: string, cityName: string) {
    saveCityMutation.reset()
    createGuideMutation.reset()
    generateCityGuideMutation.reset()
    setGenerateError(null)
    setEditingCityId(null)
    setPendingCityRequestId(requestId)
    setCityDraft({ name: cityName, description: '', image_url: '' })
    setCityValidationError(null)
    setCityGuideDraft('')
    setCityGuideError(null)
    setCityGuideStatus('')
    setIsCityFormOpen(true)
  }

  function submitCityGuideImport() {
    setCityGuideStatus('')
    const result = validateCityGuideImport(cityGuideDraft)
    if (!result.guide) {
      setCityGuideError(result.error)
      return
    }
    if (
      cityDraft.name.trim() &&
      result.guide.city.name.toLocaleLowerCase() !==
        cityDraft.name.trim().toLocaleLowerCase()
    ) {
      setCityGuideError(
        `The JSON city name must match “${cityDraft.name.trim()}”.`,
      )
      return
    }
    setCityGuideError(null)
    generateCityGuideMutation.reset()
    createGuideMutation.mutate({
      guide: result.guide,
      requestId: pendingCityRequestId,
    })
  }

  function submitCity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nameError = validateCatalogName(cityDraft.name)
    const imageError = validateImageUrl(cityDraft.image_url)
    if (nameError || imageError) {
      setCityValidationError(nameError ?? imageError)
      return
    }
    saveCityMutation.mutate({
      id: editingCityId,
      requestId: pendingCityRequestId,
      input: { ...cityDraft, name: cityDraft.name.trim() },
    })
  }

  function startAttractionEdit(attraction: Attraction) {
    saveAttractionMutation.reset()
    setEditingAttractionId(attraction.id)
    setAttractionDraft({
      name: attraction.name,
      description: attraction.description,
      image_url: attraction.image_url,
      long_description: attraction.long_description,
      gallery_image_urls: attraction.gallery_image_urls.join('\n'),
    })
    setAttractionValidationError(null)
    setIsAttractionFormOpen(true)
  }

  function startAttractionJsonEdit(attraction: Attraction) {
    saveAttractionMutation.reset()
    setJsonError(null)
    setJsonEdit({
      id: attraction.id,
      text: JSON.stringify(
        {
          name: attraction.name,
          description: attraction.description,
          imageUrl: attraction.image_url,
          longDescription: attraction.long_description,
          galleryImageUrls: attraction.gallery_image_urls,
        },
        null,
        2,
      ),
    })
  }

  function startNewAttraction() {
    saveAttractionMutation.reset()
    setEditingAttractionId(null)
    setAttractionDraft(emptyAttractionDraft)
    setAttractionValidationError(null)
    setIsAttractionFormOpen(true)
  }

  function submitAttraction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeCity) return
    const nameError = validateCatalogName(attractionDraft.name)
    const imageError = validateImageUrl(attractionDraft.image_url)
    const galleryUrls = attractionDraft.gallery_image_urls
      .split(/[\n,]/)
      .map((url) => url.trim())
      .filter(Boolean)
    const galleryError = galleryUrls.map(validateImageUrl).find(Boolean)
    const nextOrder = editingAttractionId
      ? (attractions.find((item) => item.id === editingAttractionId)
          ?.sort_order ?? 1)
      : Math.max(0, ...attractions.map((item) => item.sort_order)) + 1
    const orderError = validateSortOrder(nextOrder)
    if (nameError || imageError || galleryError || orderError) {
      setAttractionValidationError(
        nameError ?? imageError ?? galleryError ?? orderError ?? null,
      )
      return
    }
    saveAttractionMutation.mutate({
      id: editingAttractionId,
      input: {
        city_id: activeCity.id,
        ...attractionDraft,
        gallery_image_urls: galleryUrls,
        name: attractionDraft.name.trim(),
        sort_order: nextOrder,
      },
    })
  }

  function openImport(tab: ImportTab) {
    importMutation.reset()
    generatePlacesMutation.reset()
    setGenerateError(null)
    setImportValidationError(null)
    setImportTab(tab)
    setIsImportOpen(true)
  }

  function submitImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setImportSuccess(null)
    const result = validateAttractionImport(
      importDraft,
      attractions.map((attraction) => attraction.name),
    )
    if (result.places === null) {
      setImportValidationError(result.error)
      return
    }
    setImportValidationError(null)
    if (activeCity) {
      importMutation.mutate({
        cityId: activeCity.id,
        cityName: activeCity.name,
        places: result.places,
      })
    }
  }

  function submitGeneratePlaces() {
    if (!activeCity || !attractionsQuery.isSuccess) return
    const count = Number(generateCount)
    const countError = validateGeneratedCount(count)
    if (countError) {
      setGenerateError(countError)
      return
    }
    setGenerateError(null)
    setImportSuccess(null)
    importMutation.reset()
    generatePlacesMutation.mutate({
      city: activeCity,
      count,
      existingNames: attractions.map((attraction) => attraction.name),
    })
  }

  function submitGenerateCityGuide() {
    const name = cityDraft.name.trim()
    const count = Number(generateCount)
    const validationError =
      validateCatalogName(name) ??
      validateImageUrl(cityDraft.image_url) ??
      validateGeneratedCount(count)
    if (validationError) {
      setGenerateError(validationError)
      return
    }
    if (
      cities.some(
        (existing) => existing.name.trim().toLowerCase() === name.toLowerCase(),
      )
    ) {
      setGenerateError(
        `${name} already exists. Open its places and use Generate places with AI Tour Guide to add more.`,
      )
      return
    }
    setGenerateError(null)
    setCityGuideStatus('')
    createGuideMutation.reset()
    generateCityGuideMutation.mutate({
      cityName: name,
      cityDescription: cityDraft.description.trim(),
      count,
    })
  }

  function reorderTo(from: number, to: number) {
    if (
      !activeCity ||
      reorderMutation.isPending ||
      to < 0 ||
      to >= attractions.length
    ) {
      return
    }
    const ids = attractions.map((attraction) => attraction.id)
    const [moved] = ids.splice(from, 1)
    ids.splice(to, 0, moved)
    reorderMutation.mutate({ cityId: activeCity.id, ids })
  }

  const pageTitle =
    adminSection === 'cities'
      ? 'City guides'
      : adminSection === 'requests'
        ? 'City requests'
        : 'Places'
  const pageDescription =
    adminSection === 'cities'
      ? 'Every city travelers can explore. Open one to curate its places.'
      : adminSection === 'requests'
        ? 'Cities travelers have asked for. Turn a request into a full guide.'
        : 'Drag to reorder. The first places are what travelers see first.'
  const topError =
    saveCityMutation.error ??
    saveAttractionMutation.error ??
    deleteMutation.error ??
    reorderMutation.error ??
    (isImportOpen || isCityFormOpen ? null : importMutation.error) ??
    (isCityFormOpen ? null : createGuideMutation.error)

  return (
    <AdminPageFrame {...frameProps}>
      <header id="catalog" className="rise mb-8 scroll-mt-8">
        <p className="text-atlas-700 text-xs font-semibold tracking-[0.2em] uppercase">
          Catalog
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-ink text-4xl tracking-tight sm:text-5xl">
              {pageTitle}
            </h1>
            <p className="text-mute mt-2 max-w-xl text-base leading-7">
              {pageDescription}
            </p>
          </div>
          {adminSection === 'cities' ? (
            <Button size="lg" onClick={startNewCity}>
              <Plus aria-hidden="true" /> Add city
            </Button>
          ) : null}
        </div>
      </header>

      {topError ? (
        <p
          className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          <AlertTriangle
            size={18}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          {getErrorMessage(topError)}
        </p>
      ) : null}

      {toastMessage ? (
        <Toast
          key={toastMessage}
          message={toastMessage}
          onDone={() => {
            setImportSuccess(null)
            setNotice(null)
          }}
        />
      ) : null}

      {adminSection === 'cities' ? (
        <CityGrid
          cities={cities}
          health={catalogSummary?.byCity ?? null}
          onAdd={startNewCity}
          onEdit={startCityEdit}
          onDelete={(city) =>
            setPendingDelete({ type: 'city', id: city.id, name: city.name })
          }
          onOpen={(city) => {
            navigate(`/admin/places?city=${city.id}`)
            setEditingAttractionId(null)
            setIsAttractionFormOpen(false)
          }}
        />
      ) : null}

      {adminSection === 'places' ? (
        activeCity ? (
          <div className="space-y-6">
            <section className="bg-atlas-900 relative overflow-hidden rounded-[28px] text-white shadow-[0_28px_60px_-30px_#0b1f18]">
              {activeCity.image_url.trim() ? (
                <ImageThumb
                  src={activeCity.image_url}
                  alt=""
                  className="absolute inset-0 size-full opacity-35"
                />
              ) : null}
              <div className="from-atlas-950 via-atlas-950/80 contours absolute inset-0 bg-gradient-to-r to-transparent" />
              <div className="relative flex flex-wrap items-end justify-between gap-6 p-6 sm:p-8">
                <div className="min-w-0">
                  <label className="text-brass-400 block text-[11px] font-semibold tracking-[0.2em] uppercase">
                    City
                    <select
                      aria-label="Select city"
                      value={activeCity.id}
                      onChange={(event) => {
                        setSelectedCityId(event.target.value)
                        setIsAttractionFormOpen(false)
                      }}
                      className="font-display mt-1.5 block max-w-full cursor-pointer rounded-xl border-0 bg-white/10 py-2 pr-9 pl-3 text-3xl font-normal tracking-tight text-white normal-case ring-1 ring-white/20 backdrop-blur transition outline-none hover:bg-white/15 focus:ring-2 focus:ring-white/60 sm:text-4xl [&>option]:text-[#1f2a24]"
                    >
                      {cities.map((city) => (
                        <option key={city.id} value={city.id}>
                          {city.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="mt-3 flex items-center gap-3 text-sm text-white/70">
                    {activeHealth ? (
                      <span className="rounded-full bg-white/95 p-0.5">
                        <CompletionRing
                          percent={activeHealth.percent}
                          size={34}
                        />
                      </span>
                    ) : null}
                    <span>
                      {pluralize(attractions.length, 'place')} · guide
                      completeness{' '}
                      <strong className="text-white">
                        {activeHealth?.percent ?? 0}%
                      </strong>
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => openImport('generate')}
                    className="bg-brass-400 text-atlas-950 hover:bg-brass-400/90 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-lg shadow-black/20 transition hover:-translate-y-0.5"
                  >
                    <Sparkles size={16} aria-hidden="true" />
                    Generate with AI Tour Guide
                  </button>
                  <button
                    type="button"
                    onClick={startNewAttraction}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#1f2a24] transition hover:-translate-y-0.5 hover:bg-white/90"
                  >
                    <Plus size={16} aria-hidden="true" /> Add place
                  </button>
                  <button
                    type="button"
                    onClick={() => openImport('json')}
                    className="inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium text-white ring-1 ring-white/25 transition hover:bg-white/10"
                  >
                    <Upload size={16} aria-hidden="true" /> Import JSON
                  </button>
                </div>
              </div>
            </section>

            {attractionsQuery.isPending ? (
              <div
                role="status"
                aria-label="Loading places"
                className="space-y-3"
              >
                {[0, 1, 2, 3].map((item) => (
                  <Skeleton key={item} className="h-24 rounded-3xl" />
                ))}
              </div>
            ) : attractionsQuery.isError ? (
              <ErrorState
                title="Attractions could not be loaded"
                message={attractionsQuery.error.message}
                onRetry={() => void attractionsQuery.refetch()}
              />
            ) : attractions.length === 0 ? (
              <EmptyPanel
                icon={<ListPlus size={26} aria-hidden="true" />}
                title="No places in this guide yet"
                message={`Let AI Tour Guide draft the first places for ${activeCity.name}, or add them by hand. You can reorder everything afterwards.`}
              >
                <div className="flex flex-wrap justify-center gap-3">
                  <Button size="lg" onClick={() => openImport('generate')}>
                    <Sparkles aria-hidden="true" /> Generate with AI Tour Guide
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={startNewAttraction}
                  >
                    Add a place
                  </Button>
                </div>
              </EmptyPanel>
            ) : (
              <PlaceList
                places={attractions}
                freshIds={freshIds}
                isReordering={reorderMutation.isPending}
                onMove={(index, offset) => reorderTo(index, index + offset)}
                onDragReorder={reorderTo}
                onEdit={startAttractionEdit}
                onEditJson={startAttractionJsonEdit}
                onDelete={(place) =>
                  setPendingDelete({
                    type: 'attraction',
                    id: place.id,
                    name: place.name,
                  })
                }
              />
            )}
          </div>
        ) : (
          <EmptyPanel
            icon={<MapPinned size={26} aria-hidden="true" />}
            title="Add a city first"
            message="Places live inside city guides. Create a city, then come back to fill it."
          >
            <Button size="lg" onClick={() => navigate('/admin/cities?new=1')}>
              <Plus aria-hidden="true" /> Add city
            </Button>
          </EmptyPanel>
        )
      ) : null}

      {adminSection === 'requests' ? (
        <RequestList
          requests={pendingCityRequests}
          error={
            cityRequestsQuery.isError ? cityRequestsQuery.error.message : null
          }
          onCreate={(request) =>
            startCityRequest(request.id, request.city_name)
          }
        />
      ) : null}

      {isImportOpen && activeCity ? (
        <Dialog
          title={`Add places to ${activeCity.name}`}
          eyebrow="Atlas Studio"
          size="wide"
          busy={importMutation.isPending || generatePlacesMutation.isPending}
          onClose={() => setIsImportOpen(false)}
        >
          {isGeneratingPlaces ? (
            <GenerationProgress
              heading={`Building ${activeCity.name}`}
              steps={[
                'AI Tour Guide drafts places and we verify their images',
                `Save the new places to ${activeCity.name}`,
              ]}
              activeStep={generatePlacesMutation.isPending ? 0 : 1}
            />
          ) : (
            <>
              <SegmentedControl
                label="How to add places"
                value={importTab}
                onChange={setImportTab}
                options={[
                  {
                    value: 'generate',
                    label: 'Generate with AI Tour Guide',
                    icon: <Sparkles size={15} aria-hidden="true" />,
                  },
                  {
                    value: 'json',
                    label: 'Paste JSON',
                    icon: <Braces size={15} aria-hidden="true" />,
                  },
                ]}
              />
              {importTab === 'generate' ? (
                <div className="mt-5">
                  <GroqGenerator
                    title={`Let AI Tour Guide draft places for ${activeCity.name}`}
                    description="Places already in this city are skipped, and only places with a verified Wikipedia image are kept. They are added right away, so give them a quick look afterwards."
                    submitLabel="Generate and add places"
                    count={generateCount}
                    onCountChange={(value) => {
                      setGenerateCount(value)
                      setGenerateError(null)
                    }}
                    onSubmit={submitGeneratePlaces}
                    disabled={!attractionsQuery.isSuccess}
                    errors={[
                      generateError,
                      generatePlacesMutation.error
                        ? getErrorMessage(generatePlacesMutation.error)
                        : null,
                      importMutation.error
                        ? getErrorMessage(importMutation.error)
                        : null,
                    ]}
                  />
                </div>
              ) : (
                <form className="mt-5" onSubmit={submitImport} noValidate>
                  <div className="border-edge bg-atlas-50 rounded-2xl border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-ink text-sm font-semibold">
                          Use any LLM
                        </h3>
                        <p className="text-mute mt-1 max-w-xl text-xs leading-5">
                          Copy this prompt into an LLM, review the names and
                          image links, then paste its JSON response below.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void copyText(
                            importPrompt,
                            setPromptCopyStatus,
                            'Prompt copied. Paste it into an LLM, then paste its JSON response below.',
                          )
                        }
                      >
                        <ClipboardCopy aria-hidden="true" /> Copy prompt
                      </Button>
                    </div>
                    <label className="text-mute mt-3 block text-xs font-medium">
                      Prompt for {activeCity.name}
                      <textarea
                        aria-label="Prompt for LLM"
                        readOnly
                        rows={6}
                        value={importPrompt}
                        onFocus={(event) => event.currentTarget.select()}
                        className="border-edge text-ink mt-1.5 block w-full rounded-xl border bg-white px-3 py-2 font-mono text-xs leading-5 outline-none"
                      />
                    </label>
                    {promptCopyStatus ? (
                      <p role="status" className="text-atlas-700 mt-2 text-xs">
                        {promptCopyStatus}
                      </p>
                    ) : null}
                  </div>
                  <Field
                    className="mt-5"
                    label="JSON places"
                    hint="Add up to 500 places. Existing entries are kept, and the imported order values set their relative order."
                  >
                    <TextArea
                      aria-label="Attractions JSON"
                      rows={9}
                      value={importDraft}
                      onChange={(event) => {
                        setImportDraft(event.target.value)
                        setImportValidationError(null)
                        setImportSuccess(null)
                      }}
                      className="font-mono text-xs"
                      placeholder={
                        '{\n  "places": [\n    {\n      "name": "Frauenkirche",\n      "description": "A historic church.",\n      "imageUrl": "https://example.com/church.jpg",\n      "order": 1\n    }\n  ]\n}'
                      }
                    />
                  </Field>
                  {importMutation.error ? (
                    <FormError
                      message={getErrorMessage(importMutation.error)}
                    />
                  ) : null}
                  {importValidationError ? (
                    <FormError message={importValidationError} />
                  ) : null}
                  <Button
                    type="submit"
                    className="mt-5"
                    disabled={
                      importMutation.isPending || attractionsQuery.isPending
                    }
                  >
                    {importMutation.isPending
                      ? 'Importing…'
                      : 'Import attractions'}
                  </Button>
                </form>
              )}
            </>
          )}
        </Dialog>
      ) : null}

      {isCityFormOpen ? (
        <Dialog
          title={
            editingCityId
              ? 'Edit city'
              : pendingCityRequestId
                ? `Create ${cityDraft.name.trim() || 'city'}`
                : 'New city'
          }
          eyebrow={editingCityId ? 'City details' : 'Atlas Studio'}
          busy={isCityBusy}
          onClose={() => setIsCityFormOpen(false)}
        >
          {isGeneratingCity ? (
            <GenerationProgress
              heading={`Building ${cityDraft.name.trim()}`}
              steps={[
                'AI Tour Guide drafts the guide and we verify its images',
                'Create the city and its places',
              ]}
              activeStep={generateCityGuideMutation.isPending ? 0 : 1}
            />
          ) : (
            <>
              <form onSubmit={submitCity} noValidate>
                <div className="space-y-4">
                  <Field label="Name">
                    <TextInput
                      required
                      value={cityDraft.name}
                      onChange={(event) => {
                        setCityDraft({ ...cityDraft, name: event.target.value })
                        setCityGuideDraft('')
                        setCityGuideError(null)
                        setCityGuideStatus('')
                      }}
                    />
                  </Field>
                  <Field label="Description">
                    <TextArea
                      rows={3}
                      value={cityDraft.description}
                      onChange={(event) =>
                        setCityDraft({
                          ...cityDraft,
                          description: event.target.value,
                        })
                      }
                    />
                  </Field>
                  <ImageUrlField
                    value={cityDraft.image_url}
                    onChange={(image_url) =>
                      setCityDraft({ ...cityDraft, image_url })
                    }
                  />
                </div>
                {saveCityMutation.error ? (
                  <FormError
                    message={getErrorMessage(saveCityMutation.error)}
                  />
                ) : null}
                {cityValidationError ? (
                  <FormError message={cityValidationError} />
                ) : null}
                <div className="mt-6 flex flex-wrap gap-2.5">
                  <Button type="submit" disabled={isCityBusy}>
                    {saveCityMutation.isPending ? 'Saving…' : 'Save city'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isCityBusy}
                    onClick={() => {
                      setIsCityFormOpen(false)
                      setPendingCityRequestId(null)
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>

              {!editingCityId && cityDraft.name.trim() ? (
                <div className="border-edge mt-8 space-y-5 border-t pt-6">
                  <GroqGenerator
                    title={`Generate ${cityDraft.name.trim()} with AI Tour Guide`}
                    description="Creates the city and its places in one go. Only places with a verified Wikipedia image are kept, and the description and image URL above are used when filled in."
                    submitLabel="Generate and create city"
                    count={generateCount}
                    onCountChange={(value) => {
                      setGenerateCount(value)
                      setGenerateError(null)
                    }}
                    onSubmit={submitGenerateCityGuide}
                    disabled={isCityBusy}
                    errors={[
                      generateError,
                      generateCityGuideMutation.error
                        ? getErrorMessage(generateCityGuideMutation.error)
                        : null,
                      createGuideMutation.error
                        ? getErrorMessage(createGuideMutation.error)
                        : null,
                    ]}
                  />
                  <div className="border-edge bg-atlas-50 rounded-2xl border p-4">
                    <h4 className="text-ink text-sm font-semibold">
                      Prefer your own LLM?
                    </h4>
                    <p className="text-mute mt-1 text-xs leading-5">
                      Copy this prompt to generate one JSON file with the city
                      and its places, then import it below.
                    </p>
                    <textarea
                      aria-label="Prompt for city guide"
                      readOnly
                      rows={5}
                      value={cityGuidePrompt}
                      className="border-edge text-ink mt-3 block w-full rounded-xl border bg-white px-3 py-2 font-mono text-xs leading-5 outline-none"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() =>
                        void copyText(
                          cityGuidePrompt,
                          setCityGuideStatus,
                          'Prompt copied. Paste the JSON response below.',
                        )
                      }
                    >
                      <ClipboardCopy aria-hidden="true" /> Copy city guide
                      prompt
                    </Button>
                    <Field className="mt-4" label="City and places JSON">
                      <TextArea
                        aria-label="City guide JSON"
                        rows={7}
                        value={cityGuideDraft}
                        onChange={(event) => {
                          setCityGuideDraft(event.target.value)
                          setCityGuideError(null)
                          setCityGuideStatus('')
                        }}
                        className="font-mono text-xs"
                        placeholder={
                          '{\n  "city": {\n    "name": "' +
                          cityDraft.name.trim() +
                          '",\n    "description": "A city guide.",\n    "imageUrl": "https://example.com/city.jpg"\n  },\n  "places": [{\n    "name": "A notable place",\n    "description": "A short description.",\n    "longDescription": "More visitor information.",\n    "imageUrl": "https://example.com/place.jpg",\n    "galleryImageUrls": [],\n    "order": 1\n  }]\n}'
                        }
                      />
                    </Field>
                    {cityGuideError ? (
                      <FormError message={cityGuideError} />
                    ) : null}
                    {cityGuideStatus ? (
                      <p role="status" className="text-atlas-700 mt-2 text-xs">
                        {cityGuideStatus}
                      </p>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-3"
                      onClick={submitCityGuideImport}
                      disabled={isCityBusy}
                    >
                      {createGuideMutation.isPending
                        ? 'Creating guide…'
                        : 'Create city and places'}
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </Dialog>
      ) : null}

      {activeCity && isAttractionFormOpen ? (
        <Dialog
          title={editingAttractionId ? 'Edit attraction' : 'New attraction'}
          eyebrow={activeCity.name}
          size="wide"
          busy={saveAttractionMutation.isPending}
          onClose={() => setIsAttractionFormOpen(false)}
        >
          <form onSubmit={submitAttraction} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <TextInput
                  required
                  value={attractionDraft.name}
                  onChange={(event) =>
                    setAttractionDraft({
                      ...attractionDraft,
                      name: event.target.value,
                    })
                  }
                />
              </Field>
              <ImageUrlField
                value={attractionDraft.image_url}
                onChange={(image_url) =>
                  setAttractionDraft({ ...attractionDraft, image_url })
                }
              />
              <Field label="Description" className="sm:col-span-2">
                <TextArea
                  rows={3}
                  value={attractionDraft.description}
                  onChange={(event) =>
                    setAttractionDraft({
                      ...attractionDraft,
                      description: event.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Full place description" className="sm:col-span-2">
                <TextArea
                  rows={5}
                  value={attractionDraft.long_description}
                  onChange={(event) =>
                    setAttractionDraft({
                      ...attractionDraft,
                      long_description: event.target.value,
                    })
                  }
                  placeholder="Additional visitor information for the place page"
                />
              </Field>
              <Field
                label="Gallery image URLs (one per line)"
                className="sm:col-span-2"
              >
                <TextArea
                  rows={3}
                  value={attractionDraft.gallery_image_urls}
                  onChange={(event) =>
                    setAttractionDraft({
                      ...attractionDraft,
                      gallery_image_urls: event.target.value,
                    })
                  }
                  placeholder="https://example.com/gallery-1.jpg"
                />
              </Field>
            </div>
            {saveAttractionMutation.error ? (
              <FormError
                message={getErrorMessage(saveAttractionMutation.error)}
              />
            ) : null}
            {attractionValidationError ? (
              <FormError message={attractionValidationError} />
            ) : null}
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button type="submit" disabled={saveAttractionMutation.isPending}>
                {saveAttractionMutation.isPending
                  ? 'Saving…'
                  : 'Save attraction'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={saveAttractionMutation.isPending}
                onClick={() => setIsAttractionFormOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Dialog>
      ) : null}

      {jsonEdit && activeCity ? (
        <Dialog
          title="Edit place JSON"
          eyebrow={activeCity.name}
          busy={saveAttractionMutation.isPending}
          onClose={() => setJsonEdit(null)}
        >
          <p className="text-mute mb-4 text-sm leading-6">
            Update this place's content. Its identity, checklist progress, and
            recommended position are preserved. Use the ordering controls to
            move it.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              const result = validatePlaceEdit(jsonEdit.text)
              if (!result.input) {
                setJsonError(result.error)
                return
              }
              const place = attractions.find((item) => item.id === jsonEdit.id)
              if (!place) {
                setJsonError(
                  'This place is no longer available. Close and reload the guide.',
                )
                return
              }
              saveAttractionMutation.mutate({
                id: place.id,
                input: {
                  ...result.input,
                  city_id: activeCity.id,
                  sort_order: place.sort_order,
                },
              })
            }}
          >
            <Field label="Place JSON">
              <TextArea
                aria-label="Place JSON"
                rows={16}
                spellCheck={false}
                className="font-mono text-xs"
                value={jsonEdit.text}
                onChange={(event) => {
                  setJsonEdit({ ...jsonEdit, text: event.target.value })
                  setJsonError(null)
                }}
              />
            </Field>
            {jsonError ? <FormError message={jsonError} /> : null}
            {saveAttractionMutation.error ? (
              <FormError
                message={getErrorMessage(saveAttractionMutation.error)}
              />
            ) : null}
            <Button
              className="mt-5"
              type="submit"
              disabled={saveAttractionMutation.isPending}
            >
              {saveAttractionMutation.isPending
                ? 'Saving...'
                : 'Save JSON changes'}
            </Button>
          </form>
        </Dialog>
      ) : null}

      {pendingDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1f18]/70 p-4 backdrop-blur-sm">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            className="toast-in bg-card w-full max-w-md rounded-[28px] p-7 shadow-2xl"
          >
            <span className="grid size-12 place-items-center rounded-2xl bg-red-50 text-red-700">
              <AlertTriangle size={22} aria-hidden="true" />
            </span>
            <h2
              id="delete-title"
              className="font-display text-ink mt-5 text-2xl tracking-tight"
            >
              Delete {pendingDelete.name}?
            </h2>
            <p className="text-mute mt-2 text-sm leading-6">
              {pendingDelete.type === 'city'
                ? 'This also deletes its attractions and associated visit progress.'
                : 'This also deletes associated visit progress.'}
            </p>
            {deleteMutation.error ? (
              <FormError message={getErrorMessage(deleteMutation.error)} />
            ) : null}
            <div className="mt-7 flex justify-end gap-2.5">
              <Button
                variant="outline"
                disabled={deleteMutation.isPending}
                onClick={() => setPendingDelete(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(pendingDelete)}
              >
                {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
              </Button>
            </div>
          </section>
        </div>
      ) : null}
    </AdminPageFrame>
  )
}

function ImageUrlField({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}): ReactNode {
  return (
    <div>
      <Field label="Image URL (HTTPS)">
        <TextInput
          type="url"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://example.com/image.jpg"
        />
      </Field>
      {value.trim() ? (
        <ImageThumb
          src={value}
          alt="Image preview"
          className="border-edge mt-3 h-28 w-full rounded-2xl border sm:w-48"
        />
      ) : null}
    </div>
  )
}
