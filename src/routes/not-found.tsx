import { Link } from 'react-router'
import { AuthLayout } from '@/auth/auth-layout'

export function NotFoundRoute() {
  return (
    <AuthLayout title="Page not found" description="This page doesn’t exist, or you don’t have access to it.">
      <Link to="/" className="font-medium text-primary underline-offset-4 hover:underline">
        Back to Prologue
      </Link>
    </AuthLayout>
  )
}
