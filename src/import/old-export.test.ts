import { describe, expect, it } from 'vitest'
import { localDate, parseOldExport } from './old-export'

const exportFile = (projects: unknown[]) =>
  JSON.stringify({ format: 'prologue-export', version: 1, exported_at: '2026-12-14T00:00:00Z', includes_secrets: true, projects })

const project = {
  name: 'Portal',
  description: 'Customer portal',
  status: 'active',
  tags: ['Web'],
  pinned: true,
  members: [{ email: 'me@example.test', role: 'owner' }, { email: 'pat@example.test', role: 'editor' }],
  quick_links: [
    { label: 'Docs', url: 'https://docs.example.test' },
    { label: 'Broken', url: 'not a url' },
  ],
  repository: {
    url: 'https://git.example.test/portal',
    environments: [
      {
        name: 'Production',
        branch: 'main',
        releases: [{ version: '1.2.0', released_at: '2026-11-03T04:18:00+00:00', notes: null, author: 'me' }],
        env_file: 'API_URL=https://api\nAPI_KEY=abc',
        credentials: [{ label: 'Admin', fields: [{ name: 'Username', value: 'admin' }, { name: 'Password', value: 's3cret' }] }],
      },
      { name: 'Production', branch: 'main', releases: [], env_file: 'X=1', credentials: [] },
      { name: 'Development', branch: 'develop', releases: [], env_file: null, credentials: [] },
    ],
  },
  board: {
    labels: [],
    columns: [
      { name: 'Backlog', is_done: false, tasks: [] },
      { name: 'Todo', is_done: false, tasks: [{ title: 'Fix login', description: '', priority: 'high', due_date: null, labels: [], assignee: null }] },
      { name: 'In Progress', is_done: false, tasks: [] },
      { name: 'Review', is_done: false, tasks: [] },
      { name: 'Done', is_done: true, tasks: [] },
    ],
  },
}

describe('parseOldExport', () => {
  it('rejects files that are not a Prologue export', () => {
    expect(() => parseOldExport('{')).toThrow('valid JSON')
    expect(() => parseOldExport('{"format":"other"}')).toThrow('Prologue export')
  })

  it('maps a Project onto Branches, Releases, Envs, Credentials and the default Board', () => {
    const plan = parseOldExport(exportFile([project]))
    const [portal] = plan.projects
    expect(portal.name).toBe('Portal')
    expect(portal.repositoryUrl).toBe('https://git.example.test/portal')
    expect(portal.quickLinks).toEqual([{ name: 'Docs', url: 'https://docs.example.test' }])
    expect(portal.branches).toEqual([
      { name: 'main', description: 'Production' },
      { name: 'develop', description: 'Development' },
    ])
    expect(portal.releases).toHaveLength(1)
    expect(portal.releases[0]).toMatchObject({ version: '1.2.0', target: 'Production', notes: '' })
    expect(portal.envs.map((env) => env.name)).toEqual(['Production', 'Production 2'])
    expect(portal.credentials[0].fields.map((field) => field.is_secret)).toEqual([false, true])
    // An empty Backlog is dropped; Todo lands in To Do.
    expect(portal.columns.map((column) => [column.name, column.tasks.length])).toEqual([
      ['To Do', 1],
      ['In Progress', 0],
      ['Review', 0],
      ['Done', 0],
    ])
    expect(portal.warnings.some((warning) => warning.includes('Broken'))).toBe(true)
    expect(plan.dropped).toEqual(expect.arrayContaining(['Project tags', 'Pinned Projects']))
  })

  it('keeps a Backlog Column that holds Tasks', () => {
    const withBacklog = structuredClone(project)
    withBacklog.board.columns[0].tasks = [{ title: 'Later', description: '', priority: 'low', due_date: null, labels: [], assignee: null }]
    const [portal] = parseOldExport(exportFile([withBacklog])).projects
    expect(portal.columns[0]).toMatchObject({ name: 'Backlog', isDone: false })
  })
})

describe('localDate', () => {
  it('reads an ISO timestamp as a local calendar date', () => {
    expect(localDate('not a date')).toBeNull()
    expect(localDate('2026-11-03T12:00:00Z')).toMatch(/^2026-11-0[34]$/)
  })
})
