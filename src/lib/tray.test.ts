import { describe, expect, it } from 'vitest'
import { columnStages, openTaskCount, trayCells } from './tray'

const col = (id: string, position: number, is_done = false) => ({ id, position, is_done })

describe('columnStages', () => {
  it('maps the default Board to the four stages', () => {
    const stages = columnStages([col('done', 4, true), col('todo', 1), col('review', 3), col('doing', 2)])
    expect(Object.fromEntries(stages)).toEqual({ todo: 0, doing: 1, review: 2, done: 3 })
  })

  it('splits longer middles into earlier and later halves', () => {
    const stages = columnStages([col('a', 1), col('b', 2), col('c', 3), col('d', 4), col('e', 5), col('done', 6, true)])
    expect([...stages.values()]).toEqual([0, 1, 1, 2, 2, 3])
  })

  it('handles a Board with only a first Column and the Done Column', () => {
    expect(Object.fromEntries(columnStages([col('todo', 1), col('done', 2, true)]))).toEqual({ todo: 0, done: 3 })
  })
})

describe('trayCells', () => {
  it('counts Tasks outside the Done Column as open', () => {
    const cells = trayCells(
      [col('todo', 1), col('done', 2, true)],
      [
        { id: '1', title: 'One', column_id: 'todo' },
        { id: '2', title: 'Two', column_id: 'done' },
      ],
    )
    expect(openTaskCount(cells)).toBe(1)
  })
})
