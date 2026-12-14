const STEP = 1024

/**
 * A sort position between two neighbours (either may be missing), so moving one Task or Column
 * updates one row. Positions are doubles; halving leaves room for about 50 moves into one gap.
 */
export function positionBetween(before: number | undefined, after: number | undefined): number {
  if (before === undefined && after === undefined) return STEP
  if (before === undefined) return (after as number) - STEP
  if (after === undefined) return before + STEP
  return (before + after) / 2
}

/** The position for an item placed at `index` among `positions` (sorted, the item itself excluded). */
export function positionAt(positions: readonly number[], index: number): number {
  return positionBetween(positions[index - 1], positions[index])
}
