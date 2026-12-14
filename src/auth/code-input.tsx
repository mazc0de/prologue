import type { ComponentProps } from 'react'
import { cn } from 'cn'
import { Input } from '@/components/ui/input'

type CodeInputProps = Omit<ComponentProps<typeof Input>, 'onChange' | 'value'> & {
  value: string
  onChange: (code: string) => void
}

/** A 6-digit Authenticator Code field: digits only, filled by the OS from an authenticator app. */
export function CodeInput({ value, onChange, className, ...props }: CodeInputProps) {
  return (
    <Input
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      maxLength={6}
      placeholder="000000"
      spellCheck={false}
      value={value}
      onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
      className={cn('h-11 font-mono text-lg tracking-[0.35em] tabular-nums placeholder:text-muted-foreground/50 md:text-lg', className)}
      {...props}
    />
  )
}
