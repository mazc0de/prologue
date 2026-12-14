import { useState } from 'react'
import { EyeIcon, EyeOffIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { DOMAIN_ICONS } from '@/components/domain-icons'
import { EmptyIcon } from '@/components/empty-icon'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Fact, FactCopyAction } from '@/components/fact/fact'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { FormError } from '@/auth/auth-layout'
import { useCredentials, useDeleteCredential, type Credential, type CredentialField } from '@/data/credentials'
import { CredentialDialog } from '@/project/credential-dialog'
import { useProjectContext } from '@/project/project-context'

export function ProjectCredentialsRoute() {
  const { project, canEdit } = useProjectContext()
  const credentials = useCredentials(project.id)
  const remove = useDeleteCredential(project.id)
  const [editing, setEditing] = useState<Credential | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Credential | null>(null)
  const list = credentials.data ?? []

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-xl text-pretty text-muted-foreground">
          Test accounts for logging in to what this Project builds.
          {canEdit ? ' Secret fields are hidden from Viewers.' : ''}
        </p>
        {canEdit ? (
          <Button onClick={() => setEditing('new')}>
            <PlusIcon data-icon="inline-start" />
            New Credential
          </Button>
        ) : null}
      </div>

      {credentials.isError ? <FormError error={credentials.error} /> : null}
      {list.length ? (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {list.map((credential) => (
            <section key={credential.id} className="rounded-lg border border-border bg-card p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="min-w-0 truncate font-semibold">{credential.label}</h2>
                {canEdit ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${credential.label}`}>
                        <MoreHorizontalIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setEditing(credential)}>
                        <PencilIcon />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(credential)}>
                        <Trash2Icon />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>
              <div className="flex flex-col gap-1.5">
                {credential.fields.map((field) => (
                  <CredentialFact key={field.id} field={field} />
                ))}
                {!credential.fields.length ? <p className="text-small text-muted-foreground">No fields.</p> : null}
              </div>
            </section>
          ))}
        </div>
      ) : credentials.isSuccess ? (
        <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center">
          <EmptyIcon icon={DOMAIN_ICONS.credential} />
          <p className="font-semibold">No Credentials yet</p>
          <p className="mx-auto mt-1 max-w-md text-pretty text-muted-foreground">
            {canEdit
              ? 'Add a test account with any fields it needs: Merchant Code, CID, Username, Password.'
              : 'Editors add test accounts here.'}
          </p>
        </div>
      ) : null}

      <CredentialDialog
        projectId={project.id}
        credential={editing && editing !== 'new' ? editing : undefined}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.label}?`}
        description="The Credential and all its fields are deleted for everyone on this Project."
        confirmLabel="Delete Credential"
        destructive
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync(deleting.id)
          toast(`Deleted ${deleting?.label}`)
        }}
      />
    </div>
  )
}

/** A field as a Fact: its value, the field name as the gloss, Copy at the stake end. */
function CredentialFact({ field }: { field: CredentialField }) {
  const [shown, setShown] = useState(false)
  const empty = field.value === ''
  const masked = field.is_secret && !shown
  return (
    <Fact
      mono
      name={
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">{empty ? <span className="text-muted-foreground">empty</span> : masked ? '••••••••••' : field.value}</span>
          {field.is_secret && !empty ? (
            <button
              type="button"
              onClick={() => setShown(!shown)}
              aria-label={shown ? `Hide ${field.name}` : `Show ${field.name}`}
              aria-pressed={shown}
              className="shrink-0 rounded p-0.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {shown ? <EyeOffIcon className="size-3.5" /> : <EyeIcon className="size-3.5" />}
            </button>
          ) : null}
        </span>
      }
      gloss={field.is_secret ? `${field.name} · secret` : field.name}
      action={empty ? <span className="w-20" /> : <FactCopyAction value={field.value} />}
    />
  )
}
