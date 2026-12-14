import { Link } from 'react-router'
import { AuthLayout } from '@/auth/auth-layout'
import { CreateWorkspaceForm } from '@/workspace/create-workspace-form'

export function NewWorkspaceRoute() {
  return (
    <AuthLayout
      title="Create a Workspace"
      description="You’ll be its Owner. Invite people once it exists."
      footer={
        <Link to="/" className="font-medium text-primary underline-offset-4 hover:underline">
          Cancel
        </Link>
      }
    >
      <CreateWorkspaceForm />
    </AuthLayout>
  )
}
