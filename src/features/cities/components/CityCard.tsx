import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ImageWithFallback } from '@/components/shared/ImageWithFallback'
import type { Database } from '@/types/database'

type City = Database['public']['Tables']['cities']['Row']

export function CityCard({
  city,
  featured,
}: {
  city: City
  featured: boolean
}) {
  return (
    <Link
      to={`/cities/${city.id}`}
      aria-label={`Open ${city.name} city guide`}
      className={`group border-edge bg-card shadow-card hover:shadow-lift overflow-hidden rounded-3xl border transition duration-300 hover:-translate-y-1 ${featured ? 'grid md:grid-cols-[1.55fr_1fr]' : 'flex flex-col'}`}
    >
      <div className="relative overflow-hidden">
        <ImageWithFallback
          src={city.image_url}
          alt={`View of ${city.name}`}
          loading={featured ? 'eager' : 'lazy'}
          className={`transition duration-700 group-hover:scale-[1.04] ${
            featured ? 'aspect-[16/9] md:aspect-[16/10]' : 'aspect-[4/3]'
          }`}
        />
        <div className="from-atlas-950/70 pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t to-transparent" />
        {featured ? null : (
          <span className="text-atlas-950 absolute top-4 right-4 grid size-10 place-items-center rounded-full bg-white/90 opacity-0 shadow-lg backdrop-blur transition group-hover:opacity-100">
            <ArrowUpRight aria-hidden="true" size={18} />
          </span>
        )}
      </div>
      <div
        className={`flex min-w-0 flex-1 flex-col p-6 ${featured ? 'justify-center lg:p-10' : ''}`}
      >
        <p className="text-brass-600 text-xs font-semibold tracking-[0.18em] uppercase">
          City guide
        </p>
        <h2
          className={`guide-display mt-2 text-3xl break-words ${featured ? 'sm:text-5xl' : ''}`}
        >
          {city.name}
        </h2>
        <p className="text-guide-muted mt-3 line-clamp-3 text-sm leading-6 sm:text-base">
          {city.description}
        </p>
        <span className="text-guide-accent mt-auto inline-flex items-center gap-2 pt-5 font-semibold">
          Open city guide{' '}
          <ArrowUpRight
            aria-hidden="true"
            size={17}
            className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </span>
      </div>
    </Link>
  )
}
