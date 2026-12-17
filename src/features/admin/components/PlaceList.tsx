import { useState } from 'react'
import {
  Braces,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Pencil,
  Trash2,
} from 'lucide-react'
import { Chip, IconButton, ImageThumb } from '@/features/admin/components/ui'
import type { Database } from '@/types/database'

type Attraction = Database['public']['Tables']['attractions']['Row']

export function PlaceList({
  places,
  freshIds,
  isReordering,
  onMove,
  onDragReorder,
  onEdit,
  onEditJson,
  onDelete,
}: {
  places: readonly Attraction[]
  freshIds: ReadonlySet<string>
  isReordering: boolean
  onMove: (index: number, offset: -1 | 1) => void
  onDragReorder: (from: number, to: number) => void
  onEdit: (place: Attraction) => void
  onEditJson: (place: Attraction) => void
  onDelete: (place: Attraction) => void
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState('')

  function move(place: Attraction, index: number, offset: -1 | 1) {
    setAnnouncement(`Moved ${place.name} to position ${index + offset + 1}.`)
    onMove(index, offset)
  }

  function finishDrag() {
    if (dragIndex !== null && overIndex !== null && dragIndex !== overIndex) {
      onDragReorder(dragIndex, overIndex)
    }
    setDragIndex(null)
    setOverIndex(null)
  }

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      <ul className="divide-edge border-edge bg-card shadow-card divide-y overflow-hidden rounded-3xl border">
        {places.map((place, index) => {
          const missingImage = !place.image_url.trim()
          const missingDetails = !place.long_description.trim()
          const isFresh = freshIds.has(place.id)
          return (
            <li
              key={place.id}
              draggable={!isReordering}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                event.dataTransfer.setData('text/plain', place.id)
                setDragIndex(index)
              }}
              onDragOver={(event) => {
                if (dragIndex === null) return
                event.preventDefault()
                setOverIndex(index)
              }}
              onDrop={(event) => {
                event.preventDefault()
                finishDrag()
              }}
              onDragEnd={() => {
                setDragIndex(null)
                setOverIndex(null)
              }}
              className={`relative flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 transition-colors sm:px-5 ${
                isFresh ? 'fresh-row' : 'hover:bg-atlas-50/60'
              } ${dragIndex === index ? 'opacity-40' : ''} ${
                overIndex === index && dragIndex !== null && dragIndex !== index
                  ? 'shadow-[inset_0_3px_0_0_var(--color-brass-400)]'
                  : ''
              }`}
            >
              <span
                aria-hidden="true"
                className="text-mute/50 hover:text-atlas-700 hidden shrink-0 cursor-grab active:cursor-grabbing sm:block"
              >
                <GripVertical size={18} />
              </span>
              <span className="bg-atlas-100 text-atlas-800 font-display grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold">
                {place.sort_order}
              </span>
              <ImageThumb
                src={place.image_url}
                alt=""
                className="h-[4.5rem] w-28 shrink-0 rounded-xl"
              />
              <div className="min-w-48 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-ink text-base font-semibold">
                    {place.name}
                  </h3>
                  {isFresh ? <Chip tone="ai">New</Chip> : null}
                  {missingImage ? <Chip tone="warn">No image</Chip> : null}
                  {missingDetails ? (
                    <Chip tone="warn">No full text</Chip>
                  ) : null}
                </div>
                <p className="text-mute mt-1 line-clamp-2 text-sm leading-5">
                  {place.description || 'No description yet.'}
                </p>
              </div>
              <div className="flex shrink-0 items-center">
                <IconButton
                  label={`Move ${place.name} up`}
                  disabled={index === 0}
                  onClick={() => move(place, index, -1)}
                >
                  <ChevronUp size={18} />
                </IconButton>
                <IconButton
                  label={`Move ${place.name} down`}
                  disabled={index === places.length - 1}
                  onClick={() => move(place, index, 1)}
                >
                  <ChevronDown size={18} />
                </IconButton>
                <span aria-hidden="true" className="bg-edge mx-1.5 h-5 w-px" />
                <IconButton
                  label={`Edit ${place.name}`}
                  onClick={() => onEdit(place)}
                >
                  <Pencil size={16} />
                </IconButton>
                <IconButton
                  label={`Edit ${place.name} as JSON`}
                  onClick={() => onEditJson(place)}
                >
                  <Braces size={16} />
                </IconButton>
                <IconButton
                  label={`Delete ${place.name}`}
                  tone="danger"
                  onClick={() => onDelete(place)}
                >
                  <Trash2 size={16} />
                </IconButton>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
