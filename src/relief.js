// A silhouette relief has no evidence for the back of the subject. Mirror the
// visible samples on a shallow rear shell and label this explicitly in the UI.
export function depth(mask, w, h) {
  const d = Float32Array.from(mask, (x) => (x ? 1e4 : 0))
  for (const dir of [1, -1]) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const y = dir === 1 ? j : h - 1 - j,
          x = dir === 1 ? i : w - 1 - i,
          k = x + y * w
        if (!x || !y || x === w - 1 || y === h - 1) {
          d[k] = 0
          continue
        }
        const last = k - dir * w
        d[k] = Math.min(
          d[k],
          d[k - dir] + 1,
          d[last] + 1,
          d[last + 1] + Math.SQRT2,
          d[last - 1] + Math.SQRT2,
        )
      }
  }
  return d
}
// Opaque photos use an edge-connected matte so bright highlights inside a
// garment do not become holes just because their color matches the background.
export function matte(px, w, h, tolerance) {
  const mask = new Uint8Array(w * h)
  if (px.some((v, i) => i % 4 === 3 && v < 16)) {
    for (let i = 0; i < mask.length; i++) mask[i] = px[4 * i + 3] >= 100 ? 1 : 0
    return mask
  }
  const corners = [0, w - 1, (h - 1) * w, w * h - 1].map((i) => px.subarray(i * 4, i * 4 + 3))
  mask.fill(1)
  const queue = new Int32Array(mask.length)
  let end = 0
  function visit(i) {
    if (!mask[i]) return
    const k = 4 * i
    if (
      corners.some(
        (c) =>
          (c[0] - px[k]) ** 2 + (c[1] - px[k + 1]) ** 2 + (c[2] - px[k + 2]) ** 2 <=
          tolerance * tolerance,
      )
    ) {
      mask[i] = 0
      queue[end++] = i
    }
  }
  for (let y = 0; y < h; y++) {
    visit(y * w)
    visit((y + 1) * w - 1)
  }
  for (let x = 0; x < w; x++) {
    visit(x)
    visit(w * (h - 1) + x)
  }
  for (let start = 0; start < end; start++) {
    const i = queue[start]
    if (i % w) visit(i - 1)
    if (i % w < w - 1) visit(i + 1)
    visit(i - w)
    visit(i + w)
  }
  return mask
}

export async function relief(file, { resolution = 720, tolerance = 31, thickness = 1 } = {}) {
  const image = await createImageBitmap(file)
  const scale = Math.min(
    1,
    resolution / Math.max(image.width, image.height),
    Math.sqrt(1800000 / (image.width * image.height)),
  )
  const w = Math.round(image.width * scale),
    h = Math.round(image.height * scale)
  if (w < 3 || h < 3) {
    image.close()
    throw Error('Choose a larger image.')
  }
  const ctx = new OffscreenCanvas(w, h).getContext('2d')
  ctx.drawImage(image, 0, 0, w, h)
  image.close()
  const px = ctx.getImageData(0, 0, w, h).data
  const mask = matte(px, w, h, tolerance)
  const count = mask.reduce((n, v) => n + v, 0)
  if (count < 100) throw Error('Use a transparent PNG or a plain, contrasting backdrop.')
  const dist = depth(mask, w, h)
  const data = new ArrayBuffer(2 * count * 32)
  const f = new Float32Array(data),
    u = new Uint8Array(data)
  let sample = 0
  for (let i = 0; i < w * h; i++) {
    if (!mask[i]) continue
    // A rounded shell with extra overlap on steep silhouettes.
    const radius = Math.max(dist[i], h * 0.056)
    const z = thickness * 0.74 * Math.sqrt(Math.max(0, (dist[i] - 0.65) * (2 * radius - dist[i])))
    const edgeScale = Math.min(
      6,
      0.95 + 0.42 * thickness * Math.sqrt(radius / Math.max(1, dist[i])),
    )
    for (const side of [1, -1]) {
      const offset = sample++ * 32
      f.set(
        [
          ((i % w) - w / 2) / h,
          (h / 2 - Math.floor(i / w)) / h,
          (side * z) / h,
          0.75 / h,
          0.75 / h,
          edgeScale / h,
        ],
        offset / 4,
      )
      u.set(
        [px[4 * i], px[4 * i + 1], px[4 * i + 2], px[4 * i + 3], 255, 128, 128, 128],
        offset + 24,
      )
    }
  }
  return new File([data], 'Relief.splat', { type: 'application/octet-stream' })
}
