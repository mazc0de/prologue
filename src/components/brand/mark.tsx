import { cn } from 'cn'

/** The Prologue mark: a capital "P" drawn as a 5×7 grid of cells (brand/svg/prologue-mark-*.svg). */
const MARK: ReadonlyArray<ReadonlyArray<0 | 1 | 2 | 3>> = [
  [3, 3, 2, 3, 0],
  [3, 0, 1, 0, 3],
  [2, 1, 0, 0, 2],
  [3, 3, 3, 2, 0],
  [3, 0, 0, 1, 0],
  [2, 0, 1, 0, 0],
  [3, 0, 0, 0, 1],
]

const PAGE_TONES = ['bg-cell-0', 'bg-cell-1', 'bg-cell-2', 'bg-cell-3'] as const
const RAIL_TONES = ['bg-rail-cell-0', 'bg-rail-cell-1', 'bg-rail-cell-2', 'bg-rail-cell-3'] as const

type MarkProps = {
  /** Height in px; width follows the 5:7 grid. */
  size?: number
  /** `rail` for the charcoal Project rail, `page` for page surfaces. */
  tone?: 'page' | 'rail'
  className?: string
}

export function Mark({ size = 28, tone = 'page', className }: MarkProps) {
  const cell = size / (7 + 6 * 0.28)
  const gap = cell * 0.28
  const tones = tone === 'rail' ? RAIL_TONES : PAGE_TONES
  return (
    <span
      role="img"
      aria-label="Prologue"
      className={cn('inline-grid shrink-0', className)}
      style={{ gridTemplateColumns: `repeat(5, ${cell}px)`, gap }}
    >
      {MARK.flatMap((row, r) =>
        row.map((level, c) => (
          <span
            key={`${r}-${c}`}
            className={tones[level]}
            style={{ width: cell, height: cell, borderRadius: cell * 0.22 }}
          />
        )),
      )}
    </span>
  )
}
