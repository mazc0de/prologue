import type { ReactNode } from 'react'
import { cn } from 'cn'
import { useCopy } from '@/hooks/use-copy'

/*
 * A Fact is one thing worth knowing about a Project (a Branch, a Quick Link, a Credential field),
 * drawn as a plant label: name, italic gloss, and its action at the pointed stake end.
 * Not to be confused with a Task Label (GLOSSARY.md).
 */

const STAKE = 'polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)'

type FactProps = {
  name: ReactNode
  gloss?: ReactNode
  /** Set the name in the value font (Branch names, URLs, field values). */
  mono?: boolean
  action: ReactNode
  className?: string
}

export function Fact({ name, gloss, mono, action, className }: FactProps) {
  return (
    <div className={cn('rounded-l-xl bg-border p-px', className)} style={{ clipPath: STAKE }}>
      <div className="flex items-stretch rounded-l-[calc(var(--radius-xl)-1px)] bg-card" style={{ clipPath: STAKE }}>
        <div className="min-w-0 flex-1 px-3.5 py-2">
          <div className={cn('truncate', mono ? 'font-mono text-[13px] font-medium' : 'font-semibold')}>{name}</div>
          {gloss ? <div className="truncate text-gloss text-muted-foreground italic">{gloss}</div> : null}
        </div>
        <div className="flex items-stretch border-l border-border">{action}</div>
      </div>
    </div>
  )
}

const actionClass =
  'inline-flex min-w-20 items-center justify-center bg-background pr-7 pl-4 text-[13px] font-medium text-primary outline-none transition-colors duration-150 hover:bg-muted focus-visible:bg-muted focus-visible:underline'

export function FactCopyAction({ value, label = 'Copy' }: { value: string; label?: string }) {
  const { copied, copy } = useCopy()
  return (
    <button type="button" className={cn(actionClass, copied && 'text-success')} onClick={() => void copy(value)}>
      <span aria-live="polite">{copied ? 'Copied' : label}</span>
    </button>
  )
}

export function FactLinkAction({ href, label = 'Open' }: { href: string; label?: string }) {
  return (
    <a className={actionClass} href={href} target="_blank" rel="noreferrer noopener">
      {label}
    </a>
  )
}
