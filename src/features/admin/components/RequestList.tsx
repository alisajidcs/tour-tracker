import { Inbox, PartyPopper, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyPanel } from '@/features/admin/components/ui'
import { timeAgo } from '@/features/admin/overview'
import type { CityRequest } from '@/features/cities/api'

export function RequestList({
  requests,
  error,
  onCreate,
}: {
  requests: readonly CityRequest[]
  error: string | null
  onCreate: (request: CityRequest) => void
}) {
  if (error) {
    return (
      <p
        role="alert"
        className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        Requests could not be loaded: {error}
      </p>
    )
  }

  if (requests.length === 0) {
    return (
      <EmptyPanel
        icon={<PartyPopper size={26} aria-hidden="true" />}
        title="All caught up"
        message="No travelers are waiting on a city. New requests will land here as soon as someone sends one."
      />
    )
  }

  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {requests.map((request, index) => (
        <li
          key={request.id}
          style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
          className="border-edge bg-card shadow-card hover:shadow-lift rise flex items-center gap-4 rounded-3xl border p-5 transition-all duration-300 hover:-translate-y-0.5"
        >
          <span className="bg-brass-100 text-brass-600 grid size-12 shrink-0 place-items-center rounded-2xl">
            <Inbox size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-ink truncate text-2xl tracking-tight">
              {request.city_name}
            </p>
            <p className="text-mute mt-0.5 text-xs">
              Requested {timeAgo(request.created_at)} ·{' '}
              {new Date(request.created_at).toLocaleDateString()}
            </p>
          </div>
          <Button onClick={() => onCreate(request)}>
            <Sparkles aria-hidden="true" /> Create guide
          </Button>
        </li>
      ))}
    </ul>
  )
}
