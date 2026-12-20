// Companion endpoint for the eight-player Baumshow. The group picks names
// on a trust basis like the existing game. CORS is not player authentication.
// The database key stays in the function's environment.
const allowed = 'https://henrik0093.github.io'
const players = new Set(['henrik', 'alica', 'eric', 'sophia', 'fred', 'selina', 'jerome', 'moni'])
const headers = {
  'access-control-allow-origin': allowed,
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'cache-control': 'no-store',
  'vary': 'Origin'
}
const fail = (status: number) => Response.json({ error: 'Zeitwertung nicht bestätigt' }, { status, headers })
function valid(row: unknown): boolean {
  if (!row || typeof row !== 'object' || Object.keys(row).length !== 4) return false
  const { player, slot, cs, lights } = row as Record<string, unknown>
  return typeof player === 'string' && players.has(player) &&
    typeof slot === 'number' && Number.isInteger(slot) && slot >= 0 && slot <= 8 &&
    typeof cs === 'number' && Number.isInteger(cs) && cs > 0 && cs <= 360000 &&
    typeof lights === 'number' && Number.isInteger(lights) && lights >= 0 && lights <= (slot ? 3 : 0)
}
Deno.serve(async (req: Request) => {
  if (req.headers.get('origin') !== allowed) return fail(403)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (!['GET', 'POST'].includes(req.method)) return fail(405)
  let results: unknown[] = []
  if (req.method === 'POST') {
    if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return fail(415)
    const limit = 12 * 1024
    if (Number(req.headers.get('content-length')) > limit) return fail(413)
    try {
      const reader = req.body?.getReader()
      if (!reader) return fail(400)
      const bytes = new Uint8Array(limit)
      let n = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (n + value.byteLength > limit) { await reader.cancel(); return fail(413) }
        bytes.set(value, n)
        n += value.byteLength
      }
      const body = JSON.parse(new TextDecoder().decode(bytes.subarray(0, n)))
      if (!Array.isArray(body?.results) || !body.results.length || body.results.length > 72 ||
          Object.keys(body).length !== 1 || !body.results.every(valid)) return fail(400)
      results = body.results
    } catch { return fail(400) }
  }
  const base = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!base || !key) return fail(503)
  try {
    const upstream = await fetch(base + '/rest/v1/rpc/baumshow_krax_times_v1', {
      method: 'POST',
      headers: { apikey: key, authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify({ results }),
      signal: AbortSignal.timeout(6000)
    })
    if (!upstream.ok) return fail(502)
    const times = await upstream.json()
    if (!Array.isArray(times) || times.length > 72 || !times.every(valid)) return fail(502)
    return Response.json({ kind: 'krax-zeiten-v1', times }, { headers })
  } catch { return fail(503) }
})
