import { Check, LoaderCircle, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormError, TextInput } from '@/features/admin/components/ui'
import { MAX_GENERATED_PLACES } from '@/features/admin/generateGuide'

const PRESET_COUNTS = [5, 10, 15, MAX_GENERATED_PLACES]

export function GroqGenerator({
  title,
  description,
  submitLabel,
  count,
  onCountChange,
  onSubmit,
  disabled,
  errors,
}: {
  title: string
  description: string
  submitLabel: string
  count: string
  onCountChange: (count: string) => void
  onSubmit: () => void
  disabled: boolean
  errors: readonly (string | null | undefined)[]
}) {
  return (
    <div className="aurora rounded-3xl p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span className="from-atlas-600 to-atlas-800 grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg shadow-black/20">
          <Sparkles size={20} aria-hidden="true" />
        </span>
        <div>
          <h3 className="font-display text-ink text-xl tracking-tight">
            {title}
          </h3>
          <p className="text-mute mt-1 max-w-xl text-sm leading-6">
            {description}
          </p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-end gap-4">
        <div>
          <label className="text-ink block text-sm font-medium">
            Number of places
            <TextInput
              type="number"
              min={1}
              max={MAX_GENERATED_PLACES}
              value={count}
              onChange={(event) => onCountChange(event.target.value)}
              className="w-28"
            />
          </label>
          <div
            className="mt-2 flex gap-1.5"
            role="group"
            aria-label="Quick amounts"
          >
            {PRESET_COUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={count === String(preset)}
                onClick={() => onCountChange(String(preset))}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  count === String(preset)
                    ? 'bg-atlas-700 text-white'
                    : 'bg-atlas-100 text-atlas-800 hover:bg-atlas-200'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
        <Button
          type="button"
          size="lg"
          onClick={onSubmit}
          disabled={disabled}
          className="mb-7"
        >
          <Sparkles aria-hidden="true" /> {submitLabel}
        </Button>
      </div>
      {errors.map((message) =>
        message ? <FormError key={message} message={message} /> : null,
      )}
    </div>
  )
}

export function GenerationProgress({
  heading,
  steps,
  activeStep,
}: {
  heading: string
  steps: readonly string[]
  activeStep: number
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center px-4 py-10 text-center"
    >
      <div className="relative grid size-24 place-items-center">
        <span className="orb-ring from-brass-400 via-atlas-400 absolute inset-0 rounded-full bg-gradient-to-tr to-transparent opacity-70 blur-[2px]" />
        <span className="bg-card absolute inset-1.5 rounded-full" />
        <span className="orb from-atlas-600 to-atlas-800 relative grid size-14 place-items-center rounded-full bg-gradient-to-br text-white shadow-lg">
          <Sparkles size={24} aria-hidden="true" />
        </span>
      </div>
      <h3 className="font-display text-ink mt-6 text-2xl tracking-tight">
        {heading}
      </h3>
      <p className="text-mute mt-1 text-sm">
        This can take up to half a minute. Please keep this window open.
      </p>
      <ol className="mt-7 w-full max-w-sm space-y-3 text-left">
        {steps.map((step, index) => {
          const done = index < activeStep
          const active = index === activeStep
          return (
            <li
              key={step}
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition-all ${
                active
                  ? 'bg-atlas-100 text-atlas-800 font-semibold'
                  : done
                    ? 'text-atlas-700'
                    : 'text-mute/60'
              }`}
            >
              <span
                className={`grid size-6 shrink-0 place-items-center rounded-full ${
                  done
                    ? 'bg-atlas-700 text-white'
                    : active
                      ? 'text-atlas-700 bg-white'
                      : 'bg-atlas-100 text-mute/50'
                }`}
              >
                {done ? (
                  <Check size={14} aria-hidden="true" />
                ) : active ? (
                  <LoaderCircle
                    size={14}
                    aria-hidden="true"
                    className="animate-spin"
                  />
                ) : (
                  <span className="text-[11px]">{index + 1}</span>
                )}
              </span>
              {step}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
