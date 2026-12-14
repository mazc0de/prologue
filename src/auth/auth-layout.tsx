import type { ReactNode } from 'react'
import { Mark } from '@/components/brand/mark'

type AuthLayoutProps = {
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  /** Wider column for content such as Recovery Codes. */
  wide?: boolean
}

/** The single centred column every sign-in step uses. */
export function AuthLayout({ title, description, children, footer, wide }: AuthLayoutProps) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-12">
      <div className={wide ? 'w-full max-w-md' : 'w-full max-w-sm'}>
        <Mark size={36} className="mb-7" />
        <h1 className="text-title text-balance">{title}</h1>
        {description ? <p className="mt-2 text-pretty text-muted-foreground">{description}</p> : null}
        <div className="mt-7">{children}</div>
        {footer ? <div className="mt-8 text-small text-muted-foreground">{footer}</div> : null}
      </div>
    </main>
  )
}

export function FormError({ error }: { error: Error | null | undefined }) {
  if (!error) return null
  return (
    <p role="alert" className="text-small text-destructive">
      {error.message}
    </p>
  )
}
