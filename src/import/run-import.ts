import { supabase } from '@/lib/supabase'
import type { TablesInsert } from '@/lib/database.types'
import { dataError } from '@/data/errors'
import { callFunction } from '@/lib/functions'
import type { ProjectPlan } from '@/import/old-export'

export type ImportOutcome =
  | { name: string; status: 'imported'; projectId: string; problems: string[] }
  | { name: string; status: 'skipped'; reason: string }
  | { name: string; status: 'failed'; reason: string }

/** Awaits a Supabase request and returns its data, throwing its error. */
async function check<D>(request: PromiseLike<{ data: D; error: { message: string; code?: string } | null }>) {
  const result = await request
  if (result.error) throw dataError(result.error)
  return { data: result.data as NonNullable<D> }
}

/**
 * Creates one Project from its plan, as the signed-in user, so RLS and column grants apply as usual.
 * Once the Project exists, a failing part is recorded as a problem and the rest still goes in.
 */
async function importProject(workspaceId: string, plan: ProjectPlan): Promise<ImportOutcome> {
  const created = await supabase.rpc('create_project', {
    p_workspace_id: workspaceId,
    p_name: plan.name,
    p_description: plan.description,
    p_repository_url: plan.repositoryUrl ?? '',
  })
  if (created.error) return { name: plan.name, status: 'failed', reason: dataError(created.error).message }
  const projectId = created.data.id
  const problems: string[] = []
  const step = async (what: string, run: () => Promise<unknown>) => {
    try {
      await run()
    } catch (error) {
      problems.push(`${what}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  if (plan.quickLinks.length) {
    await step('Quick Links', () =>
      check(
        supabase
          .from('quick_links')
          .insert(plan.quickLinks.map((link, index) => ({ project_id: projectId, ...link, description: '', position: index + 1 }))),
      ),
    )
  }
  if (plan.branches.length) {
    await step('Branches', () =>
      check(supabase.from('branches').insert(plan.branches.map((branch, index) => ({ project_id: projectId, ...branch, position: index + 1 })))),
    )
  }
  if (plan.releases.length) {
    await step('Releases', () => check(supabase.from('releases').insert(plan.releases.map((release) => ({ project_id: projectId, ...release })))))
  }

  for (const [index, credential] of plan.credentials.entries()) {
    await step(`Credential ${credential.label}`, async () => {
      const inserted = await check(
        supabase.from('credentials').insert({ project_id: projectId, label: credential.label, position: index + 1 }).select('id').single(),
      )
      if (!credential.fields.length) return
      // project_id is filled in by a trigger; clients may not set it (column grants).
      const fields = credential.fields.map((field, position) => ({ ...field, credential_id: inserted.data.id, position: position + 1 }))
      await check(supabase.from('credential_fields').insert(fields as TablesInsert<'credential_fields'>[]))
    })
  }

  if (plan.columns.some((column) => column.tasks.length)) {
    await step('Board', async () => {
      const existing = await check(supabase.from('board_columns').select('id, name, position').eq('project_id', projectId).order('position'))
      const columns = [...existing.data]
      for (const [index, column] of plan.columns.entries()) {
        if (columns.some((c) => c.name.toLowerCase() === column.name.toLowerCase())) continue
        // A Column the default Board lacks (Backlog) goes where it stood: before the next default Column.
        const next = plan.columns.slice(index + 1).map((c) => columns.find((e) => e.name.toLowerCase() === c.name.toLowerCase()))
        const before = next.find(Boolean)
        const position = before ? before.position - 0.5 : (columns.at(-1)?.position ?? 0) + 1
        const inserted = await check(
          supabase.from('board_columns').insert({ project_id: projectId, name: column.name, position, is_done: false }).select('id, name, position').single(),
        )
        columns.push(inserted.data)
      }
      const tasks = plan.columns.flatMap((column) => {
        const columnId = columns.find((c) => c.name.toLowerCase() === column.name.toLowerCase())?.id
        return column.tasks.map((task, position) => ({
          project_id: projectId,
          column_id: columnId as string,
          title: task.title,
          description: task.description,
          priority: task.priority as TablesInsert<'tasks'>['priority'],
          due_date: task.due_date,
          position: (position + 1) * 1024,
        }))
      })
      if (tasks.length) await check(supabase.from('tasks').insert(tasks))
    })
  }

  // Envs last: each goes through save-env, which encrypts it and writes an Env Access Log row.
  for (const env of plan.envs) {
    await step(`Env ${env.name}`, () => callFunction('save-env', { projectId, name: env.name, content: env.content }))
  }

  return { name: plan.name, status: 'imported', projectId, problems }
}

/** Imports Projects one by one. A Project whose name already exists in the Workspace is skipped. */
export async function runImport(
  workspaceId: string,
  plans: ProjectPlan[],
  existingNames: string[],
  onProgress: (outcome: ImportOutcome, done: number) => void,
): Promise<ImportOutcome[]> {
  const taken = new Set(existingNames.map((name) => name.trim().toLowerCase()))
  const outcomes: ImportOutcome[] = []
  for (const plan of plans) {
    const key = plan.name.trim().toLowerCase()
    let outcome: ImportOutcome
    if (taken.has(key)) {
      outcome = { name: plan.name, status: 'skipped', reason: 'A Project with this name already exists.' }
    } else {
      try {
        outcome = await importProject(workspaceId, plan)
      } catch (error) {
        outcome = { name: plan.name, status: 'failed', reason: error instanceof Error ? error.message : String(error) }
      }
      taken.add(key)
    }
    outcomes.push(outcome)
    onProgress(outcome, outcomes.length)
  }
  return outcomes
}
