import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { Mark } from '@/components/brand/mark'
import { Fact, FactCopyAction, FactLinkAction } from '@/components/fact/fact'
import { TaskTray, type TrayCell, type TrayStage } from '@/components/task-tray/task-tray'
import { Button } from '@/components/ui/button'

/* Development-only preview of the DESIGN.md theme. Synthetic data. */

const tray = (stages: TrayStage[]): TrayCell[] =>
  stages.map((stage, i) => ({ id: String(i), title: `Task ${i + 1}`, stage }))

const PROJECTS = [
  { name: 'Merchant Portal', cells: tray([0, 0, 1, 1, 1, 2, 2, 3, 3, 3, 3, 3]) },
  { name: 'Payment Gateway API', cells: tray([0, 0, 0, 1, 2, 3, 3, 3, 3]) },
  { name: 'Settlement Service', cells: tray([0, 1, 3, 3, 3, 3]) },
  { name: 'Kiosk Android', cells: tray([0, 0, 0, 0, 1, 1, 2, 3, 3]) },
]

export function DevThemeRoute() {
  // ?scheme=dark|light previews a scheme without changing the OS setting.
  const [params] = useSearchParams()
  const scheme = params.get('scheme')
  useEffect(() => {
    if (scheme) document.documentElement.classList.toggle('dark', scheme === 'dark')
  }, [scheme])

  return (
    <div className="flex min-h-dvh">
      <nav className="flex w-68 flex-col gap-0.5 bg-sidebar p-3 text-sidebar-foreground">
        <div className="flex items-center gap-2.5 px-2 pt-1.5 pb-3.5 font-semibold text-white">
          <Mark size={20} tone="rail" />
          Acme Labs
        </div>
        <div className="mx-1 mb-3 flex justify-between rounded-lg bg-sidebar-input px-2.5 py-2 text-[13px] text-sidebar-muted">
          <span>Search Projects</span>
          <kbd className="font-sans">/</kbd>
        </div>
        <div className="px-2 pt-3 pb-1.5 text-xs text-sidebar-muted">Active · {PROJECTS.length}</div>
        {PROJECTS.map((project, i) => (
          <a
            key={project.name}
            href="#"
            aria-current={i === 0 ? 'page' : undefined}
            className="flex items-center justify-between rounded-lg px-2 py-1.5 text-[13.5px] hover:bg-sidebar-accent/60 aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground"
          >
            <span className="truncate">{project.name}</span>
            <TaskTray cells={project.cells} tone="rail" />
          </a>
        ))}
      </nav>

      <main className="flex flex-1 flex-col gap-8 px-10 py-7">
        <header className="flex items-start justify-between">
          <div>
            <h1 className="text-title">
              Merchant Portal
              <span className="ml-2.5 inline-flex rounded-full bg-status-active-bg px-2.5 py-0.5 align-[4px] text-small font-medium text-status-active">
                Active
              </span>
            </h1>
            <p className="mt-1 text-muted-foreground">Web portal where merchants see settlements and manage their outlets.</p>
          </div>
          <Button>New Task</Button>
        </header>

        <div className="grid grid-cols-[1fr_340px] gap-6">
          <section className="flex flex-col gap-1.5">
            <h2 className="mb-1 text-section text-muted-foreground">Branches · 2</h2>
            <Fact mono name="main" gloss="Production, protected. Deploys to portal.example.com." action={<FactCopyAction value="main" />} />
            <Fact mono name="staging" gloss="Staging server, auto-deploys on push." action={<FactCopyAction value="staging" />} />
            <h2 className="mt-5 mb-1 text-section text-muted-foreground">Quick Links · 1</h2>
            <Fact name="API docs" gloss="Swagger for Payment Gateway API" action={<FactLinkAction href="https://example.com" />} />
          </section>

          <aside className="rounded-xl border bg-card p-4">
            <h2 className="text-section text-muted-foreground">Board</h2>
            <p className="my-1 text-2xl font-bold tabular-nums">
              7 <span className="text-body font-normal text-muted-foreground">Open Tasks</span>
            </p>
            <TaskTray cells={PROJECTS[0].cells} size="lg" className="my-2.5" />
            <div className="flex justify-between text-small text-muted-foreground">
              <span>To Do 2</span>
              <span>In Progress 3</span>
              <span>Review 2</span>
              <span>Done 5</span>
            </div>
          </aside>
        </div>

        <section className="flex flex-wrap items-center gap-2">
          <Button>Primary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Delete Project</Button>
          <Button disabled>Disabled</Button>
          <span className="ml-4 font-mono text-[13px]">github.com/acme-labs/merchant-portal</span>
        </section>
      </main>
    </div>
  )
}
