import { ArrowRight, MapPinned, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  CompletionRing,
  EmptyPanel,
  IconButton,
  ImageThumb,
} from '@/features/admin/components/ui'
import { Button } from '@/components/ui/button'
import type { CityHealth } from '@/features/admin/overview'
import type { Database } from '@/types/database'

type City = Database['public']['Tables']['cities']['Row']

export function CityGrid({
  cities,
  health,
  onOpen,
  onEdit,
  onDelete,
  onAdd,
}: {
  cities: readonly City[]
  health: Record<string, CityHealth> | null
  onOpen: (city: City) => void
  onEdit: (city: City) => void
  onDelete: (city: City) => void
  onAdd: () => void
}) {
  if (cities.length === 0) {
    return (
      <EmptyPanel
        icon={<MapPinned size={26} aria-hidden="true" />}
        title="Your atlas is empty"
        message="Create the first city guide. You can write it by hand or let AI Tour Guide draft the city and its places for you."
      >
        <Button onClick={onAdd}>
          <Plus aria-hidden="true" /> Add city
        </Button>
      </EmptyPanel>
    )
  }

  return (
    <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {cities.map((city, index) => {
        const cityHealth = health?.[city.id]
        return (
          <li
            key={city.id}
            style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
            className="rise border-edge bg-card shadow-card hover:shadow-lift group overflow-hidden rounded-3xl border transition-all duration-300 hover:-translate-y-1"
          >
            <button
              type="button"
              onClick={() => onOpen(city)}
              className="block w-full text-left"
              aria-label={`Open ${city.name} places`}
            >
              <div className="relative h-48 overflow-hidden">
                <ImageThumb
                  src={city.image_url}
                  alt=""
                  className="size-full transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b1f18]/80 via-[#0b1f18]/10 to-transparent" />
                <h2 className="font-display absolute right-5 bottom-4 left-5 text-3xl tracking-tight text-white drop-shadow">
                  {city.name}
                </h2>
                {cityHealth ? (
                  <div className="absolute top-3 right-3 rounded-full bg-white/95 p-0.5 shadow-md">
                    <CompletionRing percent={cityHealth.percent} size={40} />
                  </div>
                ) : null}
              </div>
              <div className="px-5 pt-4">
                <p className="text-mute line-clamp-2 min-h-10 text-sm leading-5">
                  {city.description || 'No description yet.'}
                </p>
              </div>
            </button>
            <div className="flex items-center justify-between gap-2 px-5 pt-3 pb-4">
              <span className="text-atlas-700 inline-flex items-center gap-1.5 text-sm font-semibold">
                {cityHealth
                  ? `${cityHealth.placeCount} ${cityHealth.placeCount === 1 ? 'place' : 'places'}`
                  : 'Manage places'}
                <ArrowRight
                  size={15}
                  aria-hidden="true"
                  className="transition-transform group-hover:translate-x-1"
                />
              </span>
              <div className="flex">
                <IconButton
                  label={`Edit ${city.name}`}
                  onClick={() => onEdit(city)}
                >
                  <Pencil size={16} />
                </IconButton>
                <IconButton
                  label={`Delete ${city.name}`}
                  tone="danger"
                  onClick={() => onDelete(city)}
                >
                  <Trash2 size={16} />
                </IconButton>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
