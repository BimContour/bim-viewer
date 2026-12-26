# BimContour Viewer

An open-source Vue 3 and Three.js viewer for BIM model data from
[BimContour Storage](https://github.com/BimContour/bimcontour-storage). It runs as a standalone
demo and supplies the BimContour source's 3D view in [BimContour BI](https://github.com/BimContour/bimcontour-bi).

## Features

- Triangulated meshes (`positions` and `indices`) and axis-aligned bounding boxes (`bounds`), in meters.
- Revit X/Y/Z axes with Z up, orbit, pan, and zoom.
- Click to select elements. Use Ctrl or Shift to add or remove a selection. Click the background to clear it.
- Selection highlighting and synchronization with BI tables by `ElNum` and `modelVersionId`.
- Multiple model versions in one scene, full geometry pagination, and load progress.

## Run the demo

Start BimContour Storage with `npm start` in its repository. It defaults to port 8788.
Use Node.js 22 or newer for the viewer.

```powershell
npm install
npm run dev          # http://127.0.0.1:8789
npm test             # Geometry and loader tests without a browser
npm run build        # Production demo in dist/
```

Enter the Storage address in the top bar and select a published model and version. You can also
open a version directly at `http://127.0.0.1:8789/?api=http://127.0.0.1:8788&version=bcv-example`.

## Using the component

### Install from GitHub Packages

The package is published as `@bimcontour/viewer` to GitHub Packages. Use a GitHub token with
`read:packages`, map the scope to GitHub's npm registry, then install the package:

```ini
# .npmrc
@bimcontour:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

```sh
npm install @bimcontour/viewer
```

Releases are also attached to [GitHub Releases](https://github.com/BimContour/bimcontour-viewer/releases)
as installable `.tgz` archives.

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

`BimContourViewer` fills its container with a minimum height of 240 px. Use a component ref
to call `fit()` for the entire scene or `focusSelection()` for the current selection.

| Prop | Type | Description |
|---|---|---|
| `items` | `Array` | Geometry from `/api/versions/:id/geometry`, with `{guid, elNum?, name?, category?, triangles?, positions?, indices?, bounds?, modelVersionId?}` |
| `selection` | `Array` | Selection as `[{modelVersionId?, elNum?, guid?}]` or a list of element numbers. An empty array clears the selection. |

| Event | Payload |
|---|---|
| `select` | An array of selected `{modelVersionId, elNum, guid}` objects. A background click emits an empty array. |
| `ready` | `{elements, triangles}` after the scene is built. |

### Geometry

- `positions` is a flat array of vertex coordinates in `x,y,z` order. Three consecutive vertices
  form a triangle for a non-indexed mesh.
- `indices` is an optional vertex index array. Its length is a multiple of three.
- `bounds: {min:[x,y,z], max:[x,y,z]}` defines a fallback bounding box.
- Coordinates use Revit axes and meters. Colors are determined by `category`. Bounding boxes
  of the same color share a Three.js `InstancedMesh`.

## Repository layout

| Path | Purpose |
|---|---|
| `src/BimContourViewer.vue` | Vue props, events, and component methods |
| `src/core/scene.js` | Three.js scene, WebGL, orbit controls, and raycasting |
| `src/core/geometry.js` | Geometry, selection, and category color helpers |
| `src/core/storage.js` | Paginated BimContour Storage geometry loader |
| `src/App.vue` and `src/main.js` | Standalone demo |
| `tests/geometry.test.mjs` | Browser-independent geometry tests |

## BimContour BI integration

BI ships a synchronized copy under `web/src/components/bimcontour-viewer/`. It proxies geometry from
`GET /api/viewer/bimcontour/geometry` on the BI server at port 8790. Matrix selection flows into the
`selection` prop and the viewer's `select` event highlights the matching rows or report elements.

## Community and license

[Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security Policy](SECURITY.md)

The viewer and Three.js use the [MIT license](LICENSE).
