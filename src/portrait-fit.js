import Delaunator from 'delaunator'
import { MathUtils } from 'three'

let anchors
// Both sets use the same 468 MediaPipe landmarks. Rasterize the corresponding
// triangles on the studio front view, leaving unseen areas on the preset.
export async function fitPortrait(index, sheet, portrait, scan) {
  anchors ||= fetch(import.meta.env.BASE_URL + 'studio/anchors.json').then((r) => r.json())
  const target = (await anchors)[index]
  const { points } = scan
  const width = Math.floor(sheet.width / 3),
    height = sheet.height
  const size = 640
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.drawImage(portrait, 0, 0, size, size)
  const src = ctx.getImageData(0, 0, size, size).data
  const face = new Uint8ClampedArray(width * height * 4)
  const { triangles } = Delaunator.from(target)
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i],
      b = triangles[i + 1],
      c = triangles[i + 2]
    const [ax, ay] = target[a],
      [bx, by] = target[b],
      [cx, cy] = target[c]
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if (Math.abs(det) < 0.001) continue
    const x0 = Math.floor(Math.min(ax, bx, cx)),
      x1 = Math.ceil(Math.max(ax, bx, cx))
    const y0 = Math.floor(Math.min(ay, by, cy)),
      y1 = Math.ceil(Math.max(ay, by, cy))
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det
        const v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det
        const w = 1 - u - v
        if (u < 0 || v < 0 || w < 0) continue
        const px = (u * points[a][0] + v * points[b][0] + w * points[c][0]) * size
        const py = (u * points[a][1] + v * points[b][1] + w * points[c][1]) * size
        if (px < 0 || py < 0 || px >= size - 1 || py >= size - 1) continue
        const p = 4 * (Math.round(py) * size + Math.round(px))
        const k = 4 * (y * width + x)
        face[k] = src[p]
        face[k + 1] = src[p + 1]
        face[k + 2] = src[p + 2]
        face[k + 3] = 255
      }
  }
  // Distance to the edge of the fitted mask. Blur only the join, preserving
  // the eye and lip detail within the face.
  const row = 4 * width
  for (let k = row + 7; k < face.length - row; k += 4)
    face[k] = Math.min(face[k], face[k - 4] + 1, face[k - row] + 1)
  for (let k = face.length - row - 5; k > row; k -= 4) {
    face[k] = Math.min(face[k], face[k + 4] + 1, face[k + row] + 1)
  }
  const copy = sheet.data.slice()
  // A fringe can occlude the detected brow. Keep the template hairline
  // and stop fitting above the eyelids when the forehead is obstructed.
  const brow = Math.min(target[105][1], target[334][1])
  const hairline = Math.max(target[10][1], brow - 35)
  const middle = Math.round((target[105][0] + target[334][0]) / 2)
  let forehead = 0,
    cheek = 0
  for (let dx = -16; dx <= 16; dx++) {
    forehead += face[4 * (Math.round(hairline) * width + middle + dx) + 1]
    cheek += face[4 * (Math.round(target[6][1]) * width + middle + dx) + 1]
  }
  const fringe = forehead < 0.61 * cheek
  const top = fringe ? brow + 17 : brow - 22
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x),
        j = 4 * (y * sheet.width + x)
      const weight =
        MathUtils.smoothstep(face[i + 3], 2, 42) * MathUtils.smoothstep(y, top, top + 24)
      if (!weight) continue
      for (let k = 0; k < 3; k++) copy[j + k] = MathUtils.lerp(copy[j + k], face[i + k], weight)
    }
  return { ...sheet, data: copy }
}
