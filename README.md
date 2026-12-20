# BimContour Viewer

Открытый 3D-вьюер BIM-моделей по данным [BimContour Storage](https://github.com/BimContour/bimcontour-storage).
Компонент на Vue 3 и Three.js; также поставляется как самостоятельная демо-страница. Используется
в [BimContour BI](https://github.com/BimContour/bimcontour-bi) для источника BimContour.

## Возможности

- отображение триангулированных мешей (`positions`/`indices`) и габаритных боксов (`bounds`) в метрах;
- ориентированные по Revit оси X/Y/Z (Z вверх), орбита, панорамирование, зум;
- выбор элемента кликом (Ctrl/Shift — добавить/убрать), клик по пустому месту снимает выделение;
- подсветка выбранных элементов и синхронизация выделения с таблицами BI по `ElNum`/`modelVersionId`;
- несколько моделей в одной сцене (каждый элемент получает `modelVersionId`);
- загрузка всех страниц геометрии версии из BimContour Storage, прогресс загрузки.

## Запуск демо

Нужны Node.js 22+ и запущенный BimContour Storage (`npm start` в его репозитории, порт 8788).

```powershell
npm install
npm run dev          # http://127.0.0.1:8789
```

В верхней панели укажите адрес хранилища (по умолчанию `http://127.0.0.1:8788`), выберите
опубликованную модель и версию. Можно сразу открыть версию:
`http://127.0.0.1:8789/?api=http://127.0.0.1:8788&version=bcv-…`.

```powershell
npm test             # unit-тесты геометрии и загрузчика (без браузера)
npm run build        # production-сборка демо в dist/
```

## Использование компонента

```vue
<script setup>
import { ref } from 'vue'
import { BimContourViewer, loadVersionGeometry } from '@bimcontour/viewer'

const items = ref([])
const selection = ref([])

async function open(versionId) {
  const result = await loadVersionGeometry({ baseUrl: 'http://127.0.0.1:8788', versionId })
  items.value = result.items
}
</script>

<template>
  <BimContourViewer
    :items="items"
    :selection="selection"
    @select="selection = $event"
    @ready="({ elements, triangles }) => console.log(elements, triangles)"
  />
</template>
```

`BimContourViewer` занимает 100% ширины/высоты контейнера (минимум 240 px). Методы через `ref`:
`fit()` — вписать всё, `focusSelection()` — приблизить к выделению.

### Props

| Prop | Тип | Назначение |
|---|---|---|
| `items` | `Array` | Элементы геометрии из `/api/versions/:id/geometry`: `{guid, elNum?, name?, category?, triangles?, positions?, indices?, bounds?, modelVersionId?}` |
| `selection` | `Array` | Выделение: `[{modelVersionId?, elNum?, guid?}]` или список `elNum`; пустой массив снимает выделение |

### События

| Событие | Payload |
|---|---|
| `select` | Массив выбранных `{modelVersionId, elNum, guid}` (пустой — клик по фону) |
| `ready` | `{elements, triangles}` после построения сцены |

### Данные геометрии

- `positions` — плоский массив `x,y,z` для каждой вершины, три вершины на треугольник (без индексов) либо с `indices`;
- `indices` — необязательные индексы вершин (кратно 3);
- `bounds: {min:[x,y,z], max:[x,y,z]}` — габаритный бокс, если меш не выгружен;
- единицы — **метры**, координаты Revit X/Y/Z (Z вверх).

Цвет элемента детерминированно выбирается по `category`. Для `bounds`-элементов одного цвета
используется `InstancedMesh`, поэтому даже модель из десятков тысяч боксов остаётся отзывчивой.

## Структура

```text
src/
  BimContourViewer.vue     Vue-обёртка (props, события, методы)
  core/scene.js            императивная сцена Three.js (WebGL, OrbitControls, raycast)
  core/geometry.js         чистые функции: bounds, объединение, цвета, выделение
  core/storage.js          загрузчик страниц геометрии BimContour Storage
  App.vue, main.js         демо-страница
tests/geometry.test.mjs    node:test без браузера
```

## Интеграция с BimContour BI

Исходники компонента и ядра из этого репозитория поставляются в
`web/src/components/bimcontour-viewer/` BimContour BI (синхронизированная копия). BI проксирует
геометрию через `GET /api/viewer/bimcontour/geometry`, чтобы браузер обращался только к своему
серверу `:8790`, и передаёт выделение из матрицы в `selection`. Выделение в 3D возвращается в
BI событием `select` и подсвечивает строку/элементы статьи.

## Лицензия

Код распространяется по лицензии [MIT](LICENSE). Three.js распространяется по лицензии MIT.
