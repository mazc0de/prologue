/**
 * Reads a JSON export from the earlier Prologue (`format: "prologue-export"`, version 1) and maps it
 * onto this app's model. Pure: no network, so the plan can be previewed before anything is written.
 *
 * Mapping (the old app grouped everything under Repository "environments"):
 * - environment.branch   → a Branch, described with the environment names that use it
 * - environment.releases → Releases, with the environment name as the target
 * - environment.env_file → an Env named after the environment (encrypted by the save-env function)
 * - environment.credentials → Credentials; fields that look secret are marked secret
 * - board columns "Backlog"/"Todo" → this app's "To Do" unless Backlog holds Tasks, then a Backlog Column
 * Dropped, and reported: tags, pinned, Project Members other than the importer, Task Assignees and Labels.
 */

const LIMITS = {
  projectName: 80,
  projectDescription: 500,
  quickLinkName: 80,
  branchName: 200,
  branchDescription: 500,
  version: 60,
  target: 60,
  notes: 20000,
  envName: 80,
  envContent: 100_000,
  credentialLabel: 120,
  fieldName: 80,
  fieldValue: 2000,
  taskTitle: 200,
  taskDescription: 20000,
}

const SECRET_FIELD = /pass|secret|token|key|pin|otp/i
const PRIORITIES = new Set(['low', 'medium', 'high', 'urgent'])
/** This app's default Board, as create_project makes it. */
export const DEFAULT_COLUMNS = ['To Do', 'In Progress', 'Review', 'Done'] as const

export type PlannedTask = { title: string; description: string; priority: string; due_date: string | null }
export type PlannedColumn = { name: string; isDone: boolean; tasks: PlannedTask[] }

export type ProjectPlan = {
  name: string
  description: string
  repositoryUrl: string | null
  quickLinks: { name: string; url: string }[]
  branches: { name: string; description: string }[]
  releases: { version: string; target: string; released_on: string; notes: string }[]
  envs: { name: string; content: string }[]
  credentials: { label: string; fields: { name: string; value: string; is_secret: boolean }[] }[]
  /** Columns that receive Tasks or don't exist on the default Board. Default Columns are matched by name. */
  columns: PlannedColumn[]
  warnings: string[]
}

export type ImportPlan = { exportedAt: string; projects: ProjectPlan[]; dropped: string[] }

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown) => (typeof value === 'string' ? value : '')
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const isHttpUrl = (value: string) => /^https?:\/\/\S+$/i.test(value)

/** "2026-11-03T04:18:00+00:00" → "2026-11-03" in local time, like the date picker. */
export function localDate(iso: string): string | null {
  const time = Date.parse(iso)
  if (Number.isNaN(time)) return null
  const date = new Date(time)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function clip(value: string, max: number, what: string, warnings: string[]) {
  if (value.length <= max) return value
  warnings.push(`${what} was cut to ${max} characters.`)
  return value.slice(0, max)
}

function columnFor(name: string): string {
  const normal = name.trim().toLowerCase().replace(/[\s_-]+/g, ' ')
  if (normal === 'todo' || normal === 'to do') return 'To Do'
  const match = DEFAULT_COLUMNS.find((column) => column.toLowerCase() === normal)
  return match ?? name.trim()
}

export function parseOldExport(raw: string): ImportPlan {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Error('This file isn’t valid JSON.')
  }
  if (!isObject(data) || data.format !== 'prologue-export' || data.version !== 1 || !Array.isArray(data.projects)) {
    throw new Error('This isn’t a Prologue export (expected format "prologue-export", version 1).')
  }

  const dropped = new Set<string>()
  const projects = data.projects.filter(isObject).map((project): ProjectPlan => {
    const warnings: string[] = []
    const name = clip(text(project.name).trim(), LIMITS.projectName, 'The Project name', warnings)
    if (list(project.tags).length) dropped.add('Project tags')
    if (project.pinned === true) dropped.add('Pinned Projects')
    if (list(project.members).some((m) => isObject(m) && m.role !== 'owner')) dropped.add('Project Members (add them again after inviting them)')

    const repository = isObject(project.repository) ? project.repository : {}
    const repoUrl = text(repository.url).trim()
    if (repoUrl && !isHttpUrl(repoUrl)) warnings.push('The Repository URL isn’t http(s) and was skipped.')

    const quickLinks = list(project.quick_links)
      .filter(isObject)
      .flatMap((link) => {
        const url = text(link.url).trim()
        if (!isHttpUrl(url)) {
          warnings.push(`Quick Link “${text(link.label)}” has no http(s) URL and was skipped.`)
          return []
        }
        const label = text(link.label).trim() || url.replace(/^https?:\/\//, '')
        return [{ name: clip(label, LIMITS.quickLinkName, `Quick Link “${label}”`, warnings), url }]
      })

    const branchUses = new Map<string, string[]>()
    const releases: ProjectPlan['releases'] = []
    const envs: ProjectPlan['envs'] = []
    const credentials: ProjectPlan['credentials'] = []
    const envNames = new Set<string>()

    for (const environment of list(repository.environments).filter(isObject)) {
      const envName = text(environment.name).trim() || 'Environment'
      const branch = text(environment.branch).trim()
      if (branch) branchUses.set(branch, [...(branchUses.get(branch) ?? []), envName])

      for (const release of list(environment.releases).filter(isObject)) {
        const version = text(release.version).trim()
        const releasedOn = localDate(text(release.released_at))
        if (!version || !releasedOn) {
          warnings.push(`A Release in ${envName} has no version or date and was skipped.`)
          continue
        }
        releases.push({
          version: clip(version, LIMITS.version, `Release ${version}`, warnings),
          target: clip(envName, LIMITS.target, `Release target ${envName}`, warnings),
          released_on: releasedOn,
          notes: clip(text(release.notes), LIMITS.notes, `Notes of Release ${version}`, warnings),
        })
      }

      if (typeof environment.env_file === 'string' && environment.env_file.trim()) {
        // Env names are unique per Project; number repeats.
        let unique = clip(envName, LIMITS.envName - 4, `Env ${envName}`, warnings)
        for (let n = 2; envNames.has(unique.toLowerCase()); n++) unique = `${envName} ${n}`
        envNames.add(unique.toLowerCase())
        if (environment.env_file.length > LIMITS.envContent) {
          warnings.push(`Env ${unique} is over 100,000 characters and was skipped.`)
        } else {
          envs.push({ name: unique, content: environment.env_file })
        }
      }

      for (const credential of list(environment.credentials).filter(isObject)) {
        const label = text(credential.label).trim() || envName
        credentials.push({
          label: clip(label, LIMITS.credentialLabel, `Credential ${label}`, warnings),
          fields: list(credential.fields)
            .filter(isObject)
            .filter((field) => text(field.name).trim())
            .map((field) => {
              const fieldName = text(field.name).trim()
              return {
                name: clip(fieldName, LIMITS.fieldName, `Field ${fieldName}`, warnings),
                value: clip(text(field.value), LIMITS.fieldValue, `Field ${fieldName}`, warnings),
                is_secret: SECRET_FIELD.test(fieldName),
              }
            }),
        })
      }
    }

    const branches = [...branchUses].map(([branchName, uses]) => ({
      name: clip(branchName, LIMITS.branchName, `Branch ${branchName}`, warnings),
      description: clip([...new Set(uses)].join(', '), LIMITS.branchDescription, `Branch ${branchName}`, warnings),
    }))

    // Columns: merge into the default Board by name; keep any other Column only if it holds Tasks.
    const columns: PlannedColumn[] = []
    const board = isObject(project.board) ? project.board : {}
    if (list(board.labels).length) dropped.add('Labels')
    for (const column of list(board.columns).filter(isObject)) {
      const tasks = list(column.tasks)
        .filter(isObject)
        .map((task): PlannedTask => {
          if (task.assignee) dropped.add('Task Assignees')
          if (list(task.labels).length) dropped.add('Labels')
          const title = text(task.title).trim() || 'Untitled Task'
          const due = text(task.due_date)
          return {
            title: clip(title, LIMITS.taskTitle, `Task ${title}`, warnings),
            description: clip(text(task.description), LIMITS.taskDescription, `Description of ${title}`, warnings),
            priority: PRIORITIES.has(text(task.priority)) ? text(task.priority) : 'medium',
            due_date: /^\d{4}-\d{2}-\d{2}/.test(due) ? due.slice(0, 10) : null,
          }
        })
      const target = column.is_done === true ? 'Done' : columnFor(text(column.name))
      const isDefault = (DEFAULT_COLUMNS as readonly string[]).includes(target)
      if (!isDefault && !tasks.length) continue
      const existing = columns.find((c) => c.name === target)
      if (existing) existing.tasks.push(...tasks)
      else columns.push({ name: target, isDone: target === 'Done', tasks })
    }

    return {
      name: name || 'Untitled Project',
      description: clip(text(project.description).trim(), LIMITS.projectDescription, 'The description', warnings),
      repositoryUrl: repoUrl && isHttpUrl(repoUrl) ? repoUrl : null,
      quickLinks,
      branches,
      releases,
      envs,
      credentials,
      columns,
      warnings,
    }
  })

  return { exportedAt: text(data.exported_at), projects, dropped: [...dropped] }
}
