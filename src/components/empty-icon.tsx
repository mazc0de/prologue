import type { LucideIcon } from 'lucide-react'

/** The icon at the top of an empty state: a soft disc, so an empty page still says what belongs there. */
export function EmptyIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span aria-hidden className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
      <Icon className="size-5" />
    </span>
  )
}
