import { Button } from '@/components/ui/button'
import { useCopy } from '@/hooks/use-copy'

function downloadCodes(codes: string[], email: string) {
  const text = [
    `Prologue Recovery Codes for ${email}`,
    `Issued ${new Date().toISOString().slice(0, 10)}. Each code works once.`,
    '',
    ...codes,
    '',
  ].join('\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: 'prologue-recovery-codes.txt' })
  link.click()
  URL.revokeObjectURL(url)
}

/** A freshly issued set of Recovery Codes, with Copy all and Download. Shown once. */
export function RecoveryCodeList({ codes, email }: { codes: string[]; email: string }) {
  const { copied, copy } = useCopy()
  return (
    <div className="flex flex-col gap-3">
      <ol className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg border border-border bg-card px-5 py-4 font-mono text-[14px] font-medium tabular-nums">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void copy(codes.join('\n'))} className={copied ? 'text-success' : undefined}>
          <span aria-live="polite">{copied ? 'Copied' : 'Copy all'}</span>
        </Button>
        <Button variant="outline" onClick={() => downloadCodes(codes, email)}>
          Download .txt
        </Button>
      </div>
    </div>
  )
}
