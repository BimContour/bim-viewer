<script setup>
import { computed, onMounted, ref, watch } from 'vue'

import BimContourViewer from './BimContourViewer.vue'
import { loadVersionGeometry } from './core/storage.js'

const apiUrl = ref(new URLSearchParams(location.search).get('api') || 'http://127.0.0.1:8788')
const models = ref([])
const modelId = ref('')
const versionId = ref(new URLSearchParams(location.search).get('version') || '')
const items = ref([])
const selection = ref([])
const loading = ref(false)
const error = ref('')
const status = ref('Выберите опубликованную версию модели')
const viewerRef = ref(null)

const currentModel = computed(() => models.value.find((model) => model.id === modelId.value) || null)
const versions = computed(() => currentModel.value?.versions || [])
const stats = computed(() => {
  const triangles = items.value.reduce((sum, item) => sum + (Number(item.triangles) || 0), 0)
  return `${items.value.length} элементов · ${triangles} треугольников`
})

async function loadModels() {
  error.value = ''
  loading.value = true
  try {
    const response = await fetch(`${apiUrl.value.replace(/\/+$/, '')}/api/models?allVersions=1`)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const body = await response.json()
    models.value = body.items || []
    if (!currentModel.value && models.value.length) modelId.value = models.value[0].id
    if (!versionId.value && versions.value.length) versionId.value = versions.value[0].id
    if (versionId.value) await loadGeometry()
    status.value = models.value.length ? 'Модель загружена' : 'В хранилище пока нет опубликованных моделей'
  } catch (cause) {
    error.value = `Не удалось прочитать каталог: ${cause.message}. Проверьте адрес BimContour Storage (по умолчанию http://127.0.0.1:8788).`
  } finally {
    loading.value = false
  }
}

async function loadGeometry() {
  if (!versionId.value) return
  error.value = ''
  loading.value = true
  selection.value = []
  try {
    const result = await loadVersionGeometry({
      baseUrl: apiUrl.value,
      versionId: versionId.value,
      onProgress: ({ loaded, total }) => { status.value = `Загрузка геометрии: ${loaded} из ${total}` },
    })
    items.value = result.items
    status.value = result.items.length ? `Загружено: ${result.items.length} элементов` : 'В версии нет геометрии для просмотра'
  } catch (cause) {
    items.value = []
    error.value = `Не удалось загрузить геометрию: ${cause.message}`
  } finally {
    loading.value = false
  }
}

function onSourceChanged() {
  const model = models.value.find((entry) => entry.id === modelId.value)
  versionId.value = model?.versions?.[0]?.id || ''
  loadGeometry()
}

function onSelect(next) {
  selection.value = next
  status.value = next.length ? `Выбрано элементов: ${next.length}` : 'Выделение снято'
}

watch(modelId, (value) => {
  if (!value || !models.value.length) return
  if (currentModel.value && versionId.value && versions.value.some((v) => v.id === versionId.value)) return
  onSourceChanged()
})

onMounted(loadModels)
</script>

<template>
  <div class="demo-shell">
    <header class="demo-header">
      <div>
        <strong>BimContour Viewer</strong>
        <span> · открытый 3D-просмотр данных BimContour Storage</span>
      </div>
      <div class="demo-controls">
        <label>Хранилище <input v-model="apiUrl" spellcheck="false" /></label>
        <button type="button" :disabled="loading" @click="loadModels">Подключиться</button>
        <label v-if="models.length">Модель
          <select v-model="modelId">
            <option v-for="model in models" :key="model.id" :value="model.id">{{ model.name }}</option>
          </select>
        </label>
        <label v-if="versions.length">Версия
          <select v-model="versionId" @change="loadGeometry">
            <option v-for="version in versions" :key="version.id" :value="version.id">
              v{{ version.versionIndex }} · {{ version.elements }} эл. · {{ version.geometryElements }} с геометрией
            </option>
          </select>
        </label>
        <button type="button" :disabled="!items.length" @click="viewerRef?.fit()">Вписать всё</button>
        <button type="button" :disabled="!selection.length" @click="viewerRef?.focusSelection()">К выделению</button>
      </div>
    </header>
    <p v-if="error" class="demo-error">{{ error }}</p>
    <main class="demo-stage">
      <BimContourViewer ref="viewerRef" :items="items" :selection="selection" @select="onSelect" />
      <div v-if="loading" class="demo-overlay">Загрузка…</div>
      <div v-else-if="!items.length" class="demo-overlay">
        {{ models.length ? 'В выбранной версии нет геометрии' : 'Подключитесь к BimContour Storage и выберите версию' }}
      </div>
    </main>
    <footer class="demo-footer">
      <span>{{ status }}</span>
      <span>{{ stats }}</span>
      <span>ЛКМ — выбрать, Ctrl/Shift+ЛКМ — добавить к выделению, перетаскивание — орбита, колесо — масштаб</span>
    </footer>
  </div>
</template>

<style>
:root { font-family: 'Segoe UI', system-ui, sans-serif; color: #242424; background: #f5f4f2; }
body { margin: 0; }
.demo-shell { display: flex; flex-direction: column; height: 100vh; }
.demo-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 10px 14px; background: #fff; border-bottom: 1px solid #d9d9d9; flex-wrap: wrap; }
.demo-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; }
.demo-controls input, .demo-controls select { height: 26px; border: 1px solid #c5c5c5; border-radius: 4px; padding: 0 6px; font: inherit; }
.demo-controls input { width: 180px; }
.demo-controls button { height: 28px; padding: 0 10px; border: 1px solid #c5c5c5; border-radius: 4px; background: #fff; cursor: pointer; font: inherit; }
.demo-controls button:hover:not(:disabled) { border-color: #118dff; color: #0b6fcb; }
.demo-controls button:disabled { opacity: .5; cursor: default; }
.demo-stage { position: relative; flex: 1; min-height: 0; }
.demo-overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #666; pointer-events: none; }
.demo-error { margin: 0; padding: 8px 14px; color: #9d2635; background: #ffeff1; border-bottom: 1px solid #f0c4ca; }
.demo-footer { display: flex; gap: 18px; padding: 6px 14px; background: #fff; border-top: 1px solid #d9d9d9; font-size: 12px; color: #555; flex-wrap: wrap; }
</style>
