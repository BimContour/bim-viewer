import test from 'node:test'
import assert from 'node:assert/strict'

import {
  boundsMetrics,
  categoryColor,
  hasBounds,
  isItemSelected,
  itemBounds,
  selectionKey,
  unionBounds,
} from '../src/core/geometry.js'
import { loadVersionGeometry } from '../src/core/storage.js'

test('category colors are deterministic and independent of category order', () => {
  assert.equal(categoryColor('Стены'), categoryColor('Стены'))
  assert.match(categoryColor('Стены'), /^#[0-9a-f]{6}$/i)
  assert.equal(categoryColor(undefined), categoryColor('Без категории'))
})

test('bounds come from explicit bounds or from mesh positions', () => {
  assert.equal(hasBounds({ bounds: { min: [0, 0, 0], max: [1, 2, 3] } }), true)
  assert.equal(hasBounds({ bounds: { min: [0, 0], max: [1, 2, 3] } }), false)

  const mesh = { positions: [2, -1, 0.5, -3, 4, 1, 0, 0, -2] }
  assert.deepEqual(itemBounds(mesh), { min: [-3, -1, -2], max: [2, 4, 1] })
  assert.deepEqual(itemBounds({ bounds: { min: [1, 1, 1], max: [0, 2, 3] } }).min, [0, 1, 1])
  assert.deepEqual(itemBounds({}), { min: [0, 0, 0], max: [0, 0, 0] })
})

test('union bounds cover every item and metrics give usable camera values', () => {
  const union = unionBounds([
    { bounds: { min: [0, 0, 0], max: [2, 1, 1] } },
    { positions: [0, 0, 0, 4, -2, 3, 0, 0, 3] },
  ])
  assert.deepEqual(union, { min: [0, -2, 0], max: [4, 1, 3] })
  const metrics = boundsMetrics(union)
  assert.deepEqual(metrics.size, [4, 3, 3])
  assert.deepEqual(metrics.center, [2, -0.5, 1.5])
  assert.ok(metrics.radius > 2.5)
  assert.equal(unionBounds([]), null)
  assert.deepEqual(boundsMetrics({ min: [1, 1, 1], max: [1, 1, 1] }).size, [1e-6, 1e-6, 1e-6])
})

test('selection matching supports ElNum lists, version-scoped entries and GUIDs', () => {
  const item = { guid: 'g-1', elNum: 7, modelVersionId: 'bcv-1' }
  const otherVersion = { guid: 'g-2', elNum: 7, modelVersionId: 'bcv-2' }
  assert.equal(selectionKey(item), 'bcv-1:7')
  assert.equal(selectionKey({ guid: 'g-3' }), 'guid:g-3')
  assert.equal(isItemSelected(item, [7]), true)
  assert.equal(isItemSelected(item, [{ modelVersionId: 'bcv-2', elNum: 7 }]), false)
  assert.equal(isItemSelected(item, [{ modelVersionId: 'bcv-1', elNum: 7 }]), true)
  assert.equal(isItemSelected(item, [{ guid: 'g-1' }]), true)
  assert.equal(isItemSelected(otherVersion, [{ modelVersionId: 'bcv-1', elNum: 7 }]), false)
  assert.equal(isItemSelected(item, []), false)
})

test('storage loader walks all pages, tags modelVersionId and reports progress', async () => {
  const all = Array.from({ length: 5 }, (_, index) => ({ guid: `g-${index}`, elNum: index + 1, bounds: { min: [0, 0, 0], max: [1, 1, 1] } }))
  const requested = []
  const fetchImpl = async (url) => {
    requested.push(url)
    const urlObject = new URL(url)
    const offset = Number(urlObject.searchParams.get('offset'))
    const limit = Number(urlObject.searchParams.get('limit'))
    return {
      ok: true,
      json: async () => ({ total: all.length, items: all.slice(offset, offset + limit) }),
    }
  }
  const progress = []
  const result = await loadVersionGeometry({
    baseUrl: 'http://storage.local/',
    versionId: 'bcv-1',
    pageSize: 2,
    fetchImpl,
    onProgress: (entry) => progress.push(entry),
  })
  assert.equal(requested.length, 3)
  assert.match(requested[0], /\/api\/versions\/bcv-1\/geometry\?offset=0&limit=2$/)
  assert.equal(result.total, 5)
  assert.equal(result.items.length, 5)
  assert.ok(result.items.every((item) => item.modelVersionId === 'bcv-1'))
  assert.deepEqual(progress, [{ loaded: 2, total: 5 }, { loaded: 4, total: 5 }, { loaded: 5, total: 5 }])
})

test('storage loader surfaces server error messages', async () => {
  const fetchImpl = async () => ({
    ok: false,
    status: 404,
    json: async () => ({ error: { code: 'version_not_found', message: 'Версия не найдена' } }),
  })
  await assert.rejects(
    () => loadVersionGeometry({ versionId: 'bcv-missing', fetchImpl }),
    /Версия не найдена/,
  )
})
