export async function queryConvex(deploymentUrl, path, args, timeoutMs) {
  const response = await fetch(new URL('/api/query', deploymentUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, args, format: 'json' }),
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!response.ok) throw new Error(`Convex returned HTTP ${response.status}`)
  const result = await response.json()
  if (result.status !== 'success') throw new Error(`Convex query failed for ${path}`)
  return result.value
}
