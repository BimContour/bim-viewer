/**
 * Loads all geometry pages of a published version from BimContour Storage.
 * Each returned item is tagged with modelVersionId, so one viewer can show several models.
 */
export async function loadVersionGeometry({
  baseUrl = 'http://127.0.0.1:8788',
  versionId,
  fetchImpl = globalThis.fetch,
  pageSize = 2000,
  signal,
  onProgress,
} = {}) {
  if (!versionId) throw new Error('versionId обязателен')
  const root = String(baseUrl || '').replace(/\/+$/, '')
  const items = []
  let offset = 0
  let total = null
  do {
    const query = new URLSearchParams({ offset: String(offset), limit: String(pageSize) })
    const response = await fetchImpl(
      `${root}/api/versions/${encodeURIComponent(versionId)}/geometry?${query.toString()}`,
      { headers: { Accept: 'application/json' }, signal },
    )
    if (!response.ok) {
      let message = `BimContour Storage ответил HTTP ${response.status}`
      try {
        const body = await response.json()
        if (body?.error?.message) message = body.error.message
      } catch { /* keep HTTP message */ }
      throw new Error(message)
    }
    const page = await response.json()
    total = Number(page.total) || 0
    const pageItems = Array.isArray(page.items) ? page.items : []
    for (const item of pageItems) items.push({ ...item, modelVersionId: item.modelVersionId || versionId })
    offset += pageItems.length
    onProgress?.({ loaded: items.length, total })
    if (!pageItems.length) break
  } while (offset < total)
  return { versionId, total: total ?? items.length, items }
}
