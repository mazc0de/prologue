import { useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FormError } from '@/auth/auth-layout'
import { projectKeys, useWorkspaceProjects } from '@/data/projects'
import { parseOldExport, type ImportPlan } from '@/import/old-export'
import { saveLastImport } from '@/import/last-import'
import { runImport, type ImportOutcome } from '@/import/run-import'

type Stage =
  | { kind: 'pick'; error: Error | null }
  | { kind: 'preview'; plan: ImportPlan }
  | { kind: 'running' | 'done'; plan: ImportPlan; outcomes: ImportOutcome[] }

/** Settings → Import: Projects from an earlier Prologue's JSON export. */
export function ImportDialog({
  workspaceId,
  open,
  onOpenChange,
}: {
  workspaceId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [stage, setStage] = useState<Stage>({ kind: 'pick', error: null })
  const running = stage.kind === 'running'

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (running) return // An import can't be interrupted halfway through a Project.
        onOpenChange(next)
        if (!next) setStage({ kind: 'pick', error: null })
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl" showCloseButton={!running}>
        <DialogHeader>
          <DialogTitle>Import Projects</DialogTitle>
          <DialogDescription>From a JSON export of the earlier Prologue. The file is read in your browser.</DialogDescription>
        </DialogHeader>
        {stage.kind === 'pick' ? (
          <PickFile error={stage.error} onPlan={(plan) => setStage({ kind: 'preview', plan })} onError={(error) => setStage({ kind: 'pick', error })} />
        ) : stage.kind === 'preview' ? (
          <Preview
            workspaceId={workspaceId}
            plan={stage.plan}
            onBack={() => setStage({ kind: 'pick', error: null })}
            onStart={() => setStage({ kind: 'running', plan: stage.plan, outcomes: [] })}
            onProgress={(outcomes) => setStage({ kind: 'running', plan: stage.plan, outcomes })}
            onDone={(outcomes) => setStage({ kind: 'done', plan: stage.plan, outcomes })}
          />
        ) : (
          <Progress workspaceId={workspaceId} stage={stage} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function PickFile({ error, onPlan, onError }: { error: Error | null; onPlan: (plan: ImportPlan) => void; onError: (error: Error) => void }) {
  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      onPlan(parseOldExport(await file.text()))
    } catch (caught) {
      onError(caught instanceof Error ? caught : new Error('Could not read that file.'))
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed border-border px-6 py-10 text-center hover:bg-muted/50 focus-within:ring-2 focus-within:ring-ring">
        <span className="font-semibold">Choose the export file</span>
        <span className="text-small text-muted-foreground">prologue-projects-….json</span>
        <input type="file" accept="application/json,.json" className="sr-only" onChange={(event) => void choose(event)} />
      </label>
      <FormError error={error} />
    </div>
  )
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

function Preview({
  workspaceId,
  plan,
  onBack,
  onStart,
  onProgress,
  onDone,
}: {
  workspaceId: string
  plan: ImportPlan
  onBack: () => void
  onStart: () => void
  onProgress: (outcomes: ImportOutcome[]) => void
  onDone: (outcomes: ImportOutcome[]) => void
}) {
  const projects = useWorkspaceProjects(workspaceId)
  const queryClient = useQueryClient()
  const existing = new Set((projects.data ?? []).map((project) => project.name.trim().toLowerCase()))
  const fresh = plan.projects.filter((project) => !existing.has(project.name.trim().toLowerCase()))

  async function start() {
    onStart()
    const outcomes: ImportOutcome[] = []
    await runImport(workspaceId, plan.projects, [...existing], (outcome) => {
      outcomes.push(outcome)
      onProgress([...outcomes])
    })
    saveLastImport(
      workspaceId,
      outcomes.flatMap((outcome) => (outcome.status === 'imported' ? [{ id: outcome.projectId, name: outcome.name }] : [])),
    )
    await queryClient.invalidateQueries({ queryKey: projectKeys.list(workspaceId) })
    onDone(outcomes)
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="divide-y divide-border rounded-lg border border-border">
        {plan.projects.map((project, index) => {
          const taken = existing.has(project.name.trim().toLowerCase())
          const tasks = project.columns.reduce((n, column) => n + column.tasks.length, 0)
          const parts = [
            project.quickLinks.length && plural(project.quickLinks.length, 'Quick Link'),
            project.branches.length && plural(project.branches.length, 'Branch', 'Branches'),
            project.releases.length && plural(project.releases.length, 'Release'),
            project.envs.length && plural(project.envs.length, 'Env'),
            project.credentials.length && plural(project.credentials.length, 'Credential'),
            tasks && plural(tasks, 'Task'),
          ].filter(Boolean)
          return (
            <li key={index} className={cn('px-3 py-2', taken && 'text-muted-foreground')}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate font-medium">{project.name}</span>
                {taken ? <span className="shrink-0 text-small">Already exists, skipped</span> : null}
              </div>
              <p className="text-small text-muted-foreground">{parts.join(' · ') || 'Details only'}</p>
              {project.warnings.map((warning) => (
                <p key={warning} className="text-small text-warning">
                  {warning}
                </p>
              ))}
            </li>
          )
        })}
      </ul>
      <div className="flex flex-col gap-1 text-small text-muted-foreground">
        <p>
          Envs are encrypted on the way in, and each one adds an <span className="font-medium text-foreground">update</span> row to
          the Env Access Log. Credential fields named like a password, key, token or PIN are marked secret.
        </p>
        {plan.dropped.length ? <p>Not imported: {plan.dropped.join(', ')}.</p> : null}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onBack}>
          Choose another file
        </Button>
        <Button type="button" disabled={!projects.isSuccess || !fresh.length} onClick={() => void start()}>
          {fresh.length ? `Import ${plural(fresh.length, 'Project')}` : 'Nothing new to import'}
        </Button>
      </DialogFooter>
    </div>
  )
}

function Progress({
  workspaceId,
  stage,
  onClose,
}: {
  workspaceId: string
  stage: { kind: 'running' | 'done'; plan: ImportPlan; outcomes: ImportOutcome[] }
  onClose: () => void
}) {
  const total = stage.plan.projects.length
  const imported = stage.outcomes.filter((o) => o.status === 'imported').length
  const failed = stage.outcomes.filter((o) => o.status === 'failed' || (o.status === 'imported' && o.problems.length)).length
  return (
    <div className="flex flex-col gap-4">
      <p aria-live="polite" className="font-medium">
        {stage.kind === 'running'
          ? `Importing… ${stage.outcomes.length} of ${total}`
          : `Done: ${plural(imported, 'Project')} imported${failed ? `, ${failed} with problems` : ''}.`}
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary transition-[width]" style={{ width: `${(stage.outcomes.length / total) * 100}%` }} />
      </div>
      <ul className="flex flex-col gap-1.5 text-small">
        {stage.outcomes.map((outcome, index) => (
          <li key={index}>
            <span className="font-medium">
              {outcome.status === 'imported' ? (
                <Link to={`/w/${workspaceId}/p/${outcome.projectId}`} onClick={onClose} className="text-primary underline-offset-4 hover:underline">
                  {outcome.name}
                </Link>
              ) : (
                outcome.name
              )}
            </span>
            <span className="text-muted-foreground">
              {' '}
              ·{' '}
              {outcome.status === 'imported'
                ? outcome.problems.length
                  ? 'imported with problems'
                  : 'imported'
                : outcome.status === 'skipped'
                  ? `skipped: ${outcome.reason}`
                  : `failed: ${outcome.reason}`}
            </span>
            {outcome.status === 'imported'
              ? outcome.problems.map((problem) => (
                  <span key={problem} className="block text-destructive">
                    {problem}
                  </span>
                ))
              : null}
          </li>
        ))}
      </ul>
      {stage.kind === 'done' ? (
        <DialogFooter>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      ) : null}
    </div>
  )
}
