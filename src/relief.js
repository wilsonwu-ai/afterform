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
export async function relief(file) {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, 600 / Math.max(image.width, image.height))
  const w = Math.round(image.width * scale),
    h = Math.round(image.height * scale)
  const ctx = new OffscreenCanvas(w, h).getContext('2d')
  ctx.drawImage(image, 0, 0, w, h)
  image.close()
  const px = ctx.getImageData(0, 0, w, h).data
  const mask = new Uint8Array(w * h)
  const alpha = px.some((v, i) => i % 4 === 3 && v < 16)
  const corners = [0, w - 1, (h - 1) * w, w * h - 1].map((i) => px.subarray(i * 4, i * 4 + 3))
  let count = 0
  for (let i = 0; i < mask.length; i++) {
    const k = 4 * i
    if (px[k + 3] < 72) continue
    if (
      !alpha &&
      corners.some((c) => Math.hypot(c[0] - px[k], c[1] - px[k + 1], c[2] - px[k + 2]) < 31)
    )
      continue
    mask[i] = 1
    count++
  }
  if (count < 100) throw Error('Use a transparent PNG or a plain, contrasting backdrop.')
  const dist = depth(mask, w, h)
  const data = new ArrayBuffer(2 * count * 32)
  const f = new Float32Array(data),
    u = new Uint8Array(data)
  let sample = 0
  for (let i = 0; i < w * h; i++) {
    if (!mask[i]) continue
    const z = 0.67 * Math.sqrt(dist[i] * (dist[i] + 9))
    for (const side of [1, -1]) {
      const offset = sample++ * 32
      f.set(
        [
          ((i % w) - w / 2) / h,
          (h / 2 - Math.floor(i / w)) / h,
          (side * z) / h,
          0.75 / h,
          0.75 / h,
          1.1 / h,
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
