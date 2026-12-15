import { cn } from 'cn'
import { PROJECT_ICON_NAMES, PROJECT_ICONS, isProjectIconName } from '@/components/project-icons'

const TILE =
  'grid h-9 w-full cursor-pointer place-items-center rounded-md border border-transparent text-muted-foreground transition-colors hover:bg-muted hover:text-foreground has-checked:border-primary has-checked:bg-accent has-checked:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50'

const iconLabel = (name: string) => (name.charAt(0).toUpperCase() + name.slice(1)).replaceAll('-', ' ')

/**
 * Picks a Project's icon. Native radios, so arrow keys move between tiles. `null` is Auto:
 * the icon comes from the Project id, which keeps a list of Projects varied without anyone choosing.
 */
export function ProjectIconPicker({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
  const selected = isProjectIconName(value) ? value : null
  return (
    <div role="radiogroup" aria-labelledby="project-icon-label" className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1">
      <label title="Auto: picked from the Project" className={cn(TILE, 'text-[11px] font-medium')}>
        <input
          type="radio"
          name="project-icon"
          className="sr-only"
          checked={selected === null}
          onChange={() => onChange(null)}
          aria-label="Auto"
        />
        Auto
      </label>
      {PROJECT_ICON_NAMES.map((name) => {
        const Icon = PROJECT_ICONS[name]
        return (
          <label key={name} title={iconLabel(name)} className={TILE}>
            <input
              type="radio"
              name="project-icon"
              className="sr-only"
              checked={selected === name}
              onChange={() => onChange(name)}
              aria-label={iconLabel(name)}
            />
            <Icon aria-hidden className="size-4" />
          </label>
        )
      })}
    </div>
  )
}
