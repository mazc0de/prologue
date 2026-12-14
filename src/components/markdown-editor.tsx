import { useState } from 'react'
import { cn } from 'cn'
import { Markdown } from '@/components/markdown'
import { Textarea } from '@/components/ui/textarea'

/** A Markdown textarea with Write and Preview modes. */
export function MarkdownEditor({
  id,
  label,
  value,
  onChange,
  rows = 10,
  maxLength = 20000,
  autoFocus,
  placeholder = 'Markdown: **bold**, - lists, `code`, [links](https://…)',
  className,
}: {
  id?: string
  /** Accessible name of the textarea, such as "Description, in Markdown". */
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  maxLength?: number
  autoFocus?: boolean
  placeholder?: string
  className?: string
}) {
  const [preview, setPreview] = useState(false)
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <div role="tablist" aria-label={`${label}: mode`} className="flex gap-1 text-small">
        {(['Write', 'Preview'] as const).map((mode) => (
          <button
            key={mode}
            role="tab"
            type="button"
            aria-selected={(mode === 'Preview') === preview}
            onClick={() => setPreview(mode === 'Preview')}
            className={cn(
              'rounded-md px-2 py-1 font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring',
              (mode === 'Preview') === preview && 'bg-muted text-foreground',
            )}
          >
            {mode}
          </button>
        ))}
      </div>
      {preview ? (
        <div className="min-h-40 rounded-lg border border-border p-3">
          {value.trim() ? <Markdown>{value}</Markdown> : <p className="text-muted-foreground">Nothing to preview.</p>}
        </div>
      ) : (
        <Textarea
          id={id}
          autoFocus={autoFocus}
          aria-label={label}
          rows={rows}
          maxLength={maxLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="min-h-40 font-mono text-[13px] md:text-[13px]"
        />
      )}
    </div>
  )
}
