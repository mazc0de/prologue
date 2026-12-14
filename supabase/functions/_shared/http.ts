export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

/** Wraps a POST handler with CORS, JSON parsing and error mapping. */
export function handle(handler: (req: Request, body: Record<string, unknown>) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
    try {
      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
      return await handler(req, body)
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status)
      console.error(error)
      return json({ error: 'Something went wrong' }, 500)
    }
  }
}

export function requireString(body: Record<string, unknown>, key: string, maxLength = 200): string {
  const value = body[key]
  if (typeof value !== 'string' || value.trim() === '' || value.length > maxLength) {
    throw new HttpError(400, `Missing or invalid "${key}"`)
  }
  return value
}

export function requireUuid(body: Record<string, unknown>, key: string): string {
  const value = requireString(body, key, 36)
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new HttpError(400, `Invalid "${key}"`)
  }
  return value
}
