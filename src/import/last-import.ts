/** The Projects the last import created in a Workspace, kept in this browser so it can be undone. */
export type LastImport = { at: string; projects: { id: string; name: string }[] }

const key = (workspaceId: string) => `prologue.last-import.${workspaceId}`

export function loadLastImport(workspaceId: string): LastImport | null {
  try {
    const value = JSON.parse(localStorage.getItem(key(workspaceId)) ?? 'null') as LastImport | null
    return value && Array.isArray(value.projects) && value.projects.length ? value : null
  } catch {
    return null
  }
}

export function saveLastImport(workspaceId: string, projects: LastImport['projects']) {
  if (!projects.length) return
  localStorage.setItem(key(workspaceId), JSON.stringify({ at: new Date().toISOString(), projects } satisfies LastImport))
}

export function clearLastImport(workspaceId: string) {
  localStorage.removeItem(key(workspaceId))
}
