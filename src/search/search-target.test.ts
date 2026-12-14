import { describe, expect, it } from 'vitest'
import type { SearchResult } from '@/data/search'
import { groupResults, searchTarget } from './search-target'

const result = (kind: SearchResult['kind'], id = 'x', url: string | null = null): SearchResult => ({
  kind,
  id,
  project_id: 'p1',
  project_name: 'Portal',
  title: id,
  detail: '',
  url,
})

describe('searchTarget', () => {
  it('opens a Task on its Board', () => {
    expect(searchTarget('w1', result('task', 't1'))).toEqual({ path: '/w/w1/p/p1/board?task=t1' })
  })
  it('opens a Note by id and a Project at its Overview', () => {
    expect(searchTarget('w1', result('note', 'n1'))).toEqual({ path: '/w/w1/p/p1/notes/n1' })
    expect(searchTarget('w1', result('project', 'p1'))).toEqual({ path: '/w/w1/p/p1' })
  })
  it('sends a Quick Link to its own URL', () => {
    expect(searchTarget('w1', result('quick_link', 'q1', 'https://example.com'))).toEqual({ url: 'https://example.com' })
  })
})

describe('groupResults', () => {
  it('keeps ranked order inside groups and orders groups by their first result', () => {
    const groups = groupResults([result('task', 'a'), result('project', 'b'), result('task', 'c')])
    expect(groups.map(([kind, items]) => [kind, items.map((item) => item.id)])).toEqual([
      ['task', ['a', 'c']],
      ['project', ['b']],
    ])
  })
})
