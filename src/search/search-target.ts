import type { SearchKind, SearchResult } from '@/data/search'

export const SEARCH_GROUPS: Record<SearchKind, string> = {
  project: 'Projects',
  task: 'Tasks',
  note: 'Notes',
  release: 'Releases',
  credential: 'Credentials',
  env: 'Envs',
  branch: 'Branches',
  quick_link: 'Quick Links',
}

/** Where a result leads: a page in the app, or a Quick Link's own URL. */
export function searchTarget(workspaceId: string, result: SearchResult): { path: string } | { url: string } {
  if (result.kind === 'quick_link' && result.url) return { url: result.url }
  const project = `/w/${workspaceId}/p/${result.project_id}`
  switch (result.kind) {
    case 'task':
      return { path: `${project}/board?task=${result.id}` }
    case 'note':
      return { path: `${project}/notes/${result.id}` }
    case 'release':
      return { path: `${project}/releases` }
    case 'credential':
      return { path: `${project}/credentials` }
    case 'env':
      return { path: `${project}/envs` }
    default:
      return { path: project }
  }
}

/** Results grouped by kind, groups in the order their best result ranks. */
export function groupResults(results: SearchResult[]): [SearchKind, SearchResult[]][] {
  const groups = new Map<SearchKind, SearchResult[]>()
  for (const result of results) {
    const group = groups.get(result.kind)
    if (group) group.push(result)
    else groups.set(result.kind, [result])
  }
  return [...groups]
}
