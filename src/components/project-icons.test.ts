import { describe, expect, it } from 'vitest'
import { automaticProjectIcon, PROJECT_ICON_NAMES, projectIconName } from './project-icons'

const ids = Array.from({ length: 200 }, (_, i) => `00000000-0000-4000-8000-${i.toString(16).padStart(12, '0')}`)

describe('automaticProjectIcon', () => {
  it('gives the same Project the same icon every time', () => {
    expect(automaticProjectIcon(ids[7])).toBe(automaticProjectIcon(ids[7]))
  })

  it('spreads nearly identical ids over many icons', () => {
    const used = new Set(ids.map(automaticProjectIcon))
    expect(used.size).toBeGreaterThan(PROJECT_ICON_NAMES.length * 0.75)
  })
})

describe('projectIconName', () => {
  it('uses the chosen icon', () => {
    expect(projectIconName({ id: ids[0], icon: 'store' })).toBe('store')
  })

  it('falls back to the automatic icon when none is chosen or the name is unknown', () => {
    expect(projectIconName({ id: ids[0], icon: null })).toBe(automaticProjectIcon(ids[0]))
    expect(projectIconName({ id: ids[0], icon: 'retired-icon' })).toBe(automaticProjectIcon(ids[0]))
    expect(projectIconName({ id: ids[0], icon: 'toString' })).toBe(automaticProjectIcon(ids[0]))
  })
})
