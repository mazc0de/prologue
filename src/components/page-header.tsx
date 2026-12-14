import type { ReactNode } from 'react'

export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-title text-balance">{title}</h1>
        {description ? <p className="mt-1 text-pretty text-muted-foreground">{description}</p> : null}
      </div>
      {actions}
    </div>
  )
}

/** A section heading in the DESIGN.md style: small, semibold, secondary colour, with an optional count. */
export function SectionHeading({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <h2 className="mt-9 mb-3 text-section text-muted-foreground first:mt-0">
      {children}
      {count !== undefined ? <span className="tabular-nums"> · {count}</span> : null}
    </h2>
  )
}
