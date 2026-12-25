import { MathUtils } from 'three'

const { lerp, smoothstep: smooth } = MathUtils
const { abs, min, max, floor } = Math
let landmarks
export async function expressionMaps(index, name, studioImage) {
  const [sheet, anchors] = await Promise.all([
    studioImage(name + '-expressions'),
    (landmarks ||= fetch(import.meta.env.BASE_URL + 'studio/expressions.json')
      .then((r) => r.json())
      .catch(() => {
        landmarks = null
        return null
      })),
  ])
  if (!sheet || !anchors) return null
  const points = anchors[index]
  return { sheet, points }
}

// In the neutral front photograph, identify the two eye sockets and oral
// region separately. Reproject the matching studies into those regions.
// For smiles, straighten the corners here. The 3D muscles lift them again.
function region(points, zone) {
  const oral = zone === 0
  const [a, b] = [
    [61, 291],
    [33, 133],
    [362, 263],
    [33, 263],
  ][zone]
  const [u, v] = [
    [13, 14],
    [33, 133],
    [362, 263],
    [6, 6],
  ][zone]
  return points.map((p, index) => {
    const x = (p[a][0] + p[b][0]) * 0.5,
      y = (p[u][1] + p[v][1]) * 0.5
    const radius = (p[b][0] - p[a][0]) * 0.5
    const tilt = (p[b][1] - p[a][1]) * 0.5
    const curve = oral ? (p[a][1] + p[b][1]) * 0.5 - y : 0
    const scale = (p[263][0] - p[33][0]) / (points[0][263][0] - points[0][33][0])
    return { x, y, radius, tilt, curve, scale, index }
  })
}
function readPixel(image, x, y, out) {
  const i = floor(x),
    j = floor(y),
    fx = x - i,
    fy = y - j,
    k = 4 * (j * image.width + i)
  const src = image.data,
    next = k + image.width * 4
  for (let c = 0; c < 3; c++)
    out[c] = lerp(
      lerp(src[k + c], src[k + 4 + c], fx),
      lerp(src[next + c], src[next + 4 + c], fx),
      fy,
    )
}

// Only prepare the affected texels. The full-resolution neutral texture stays
// immutable so a pinned comparison can use the same model independently.
export function prepareSkin(maps, base, subject, rows, scale, gain) {
  const { sheet, points } = maps
  const w = base.width,
    h = base.height
  const left = floor(w * 0.32),
    top = floor(h * 0.27),
    width = w - left * 2,
    height = floor(h * 0.49)
  const src = base.getContext('2d').getImageData(left, top, width, height)
  const zones = [0, 1, 2, 3].map((i) => region(points, i))
  const samples = [],
    layers = points.map((_, i) => (i ? new Uint8ClampedArray(src.data.length) : src.data))
  const pixel = [0, 0, 0]
  for (let j = 0; j < height; j++) {
    const r = rows[top + j],
      y = r.fy * scale
    for (let i = 0; i < width; i++) {
      const angle = ((i + left + 0.5) / w - 0.5) * 2 * Math.PI
      const x = (subject.front + Math.sin(angle) * r.front) * scale
      const region = y > points[0][2][1] - 7 ? 0 : x < points[0][6][0] ? 1 : 2
      const list = zones[region],
        z = list[0]
      const u = (x - z.x) / z.radius
      const bend = min(1.24, u * u)
      const dy = y - z.y - u * z.tilt - bend * z.curve
      const d = dy / z.radius
      const nose = zones[3][0]
      const bridge =
        1 - smooth(Math.hypot((x - nose.x) / 55, (y - points[0][1][1] + 22) / 64), 0.62, 1.15)
      let mask =
        region === 0
          ? (1 - smooth(Math.hypot(u, d * 1.23), 1.07, 1.68)) *
            smooth(y, points[0][2][1] - 7, points[0][2][1] + 12)
          : (1 - smooth(Math.hypot(u, d * 1.42), 1.08, 1.96)) *
            (1 - smooth(y, points[0][2][1] - 18, points[0][2][1] - 7))
      mask *= 1 - smooth(abs(angle), 0.72, 1.11)
      if (!mask && !bridge) continue
      const k = 4 * (j * width + i)
      const eye = region !== 0
      const iris = eye ? (1 - smooth(abs(u), 0.31, 0.97)) * (1 - smooth(abs(d), 0.11, 0.35)) : 0
      const aperture = eye
        ? 0
        : (1 - smooth(abs(u), 0.3, 1)) * (1 - smooth(abs(d), 0.2, 0.88)) * Math.tanh(d * 10)
      samples.push(k, region, mask, bridge, smooth(x, nose.x - 42, nose.x + 42), iris, aperture)
      for (const t of list) {
        if (!t.index) continue
        let visibility = 1
        if (t.index === 6) {
          const target = zones[3][6]
          readPixel(
            sheet,
            target.x + (x - nose.x) * target.scale,
            target.y + (y - nose.y) * target.scale,
            pixel,
          )
        } else {
          // The jaw already stretches the lower lip. Compensate here
          // so teeth retain their proportions when the mouth opens.
          const compression = eye ? 1 : t.index === 2 ? 1.38 : t.index === 3 ? 1.48 : 1.04
          const breadth = !eye && t.index === 2 ? 0.91 : 1
          const tx = t.x + u * t.radius * breadth
          const ty = t.y + dy * t.scale * compression + u * t.tilt + bend * t.curve
          readPixel(sheet, tx, ty, pixel)
          // Keep the original nostrils above each mouth study.
          if (!eye) visibility = smooth(ty, points[t.index][2][1] + 2, points[t.index][2][1] + 14)
        }
        if (gain) {
          const amount = smooth(-r.y, -0.066, -0.03)
          for (let c = 0; c < 3; c++) pixel[c] *= lerp(1, gain[c], amount)
        }
        if (visibility < 1)
          for (let c = 0; c < 3; c++) pixel[c] = lerp(src.data[k + c], pixel[c], visibility)
        layers[t.index].set(pixel, k)
      }
    }
  }
  return { samples: new Float32Array(samples), layers, left, top, width, height }
}

export function animateSkin(map, original, prepared) {
  const { samples, layers, left, top, width, height } = prepared
  const [base, smile, grin, open, kiss, lids, scrunch] = layers
  let ctx, patch
  const init = () => {
    const canvas = document.createElement('canvas')
    canvas.width = original.width
    canvas.height = original.height
    ctx = canvas.getContext('2d')
    ctx.drawImage(original, 0, 0)
    patch = ctx.createImageData(width, height)
    patch.data.set(base)
    map.image = canvas
  }
  let previous
  return (s) => {
    const controls = [
      s.smile,
      s.smileRight,
      s.mouth,
      s.pucker,
      s.blink,
      s.wink,
      s.wrinkle,
      s.wrinkleRight,
      s.gazeX,
      s.gazeY,
    ]
    if (!ctx && !controls.some(Boolean)) return
    if (!ctx) init()
    const out = patch.data
    const signature = controls.join()
    if (previous === signature) return
    previous = signature
    const jaw = smooth(s.mouth, 4, 16)
    const teeth = smooth((s.smile + s.smileRight) * 0.5, 33, 50)
    const purse = smooth(s.pucker, 18, 75) * (1 - jaw)
    const sx = s.gazeX * 0.098,
      sy = s.gazeY * 0.042
    const sample = (i, rise) => lerp(base[i], lerp(smile[i], grin[i], jaw), rise * 0.78)
    for (let n = 0; n < samples.length; n += 7) {
      const k = samples[n],
        region = samples[n + 1],
        mask = samples[n + 2],
        side = samples[n + 4]
      const rise = smooth(lerp(s.smileRight, s.smile, side), 10, 75)
      const wrinkle = samples[n + 3] * lerp(s.wrinkleRight, s.wrinkle, side) * 0.01
      if (!region) {
        // Keep the interior of the mouth continuous across left/right edits.
        const amount = mask * max(rise, jaw, purse)
        const aperture = samples[n + 6]
        const openOffset = 4 * width * Math.round(aperture * (1 - s.mouth / 100) * 18)
        const grinOffset = 4 * width * Math.round(aperture * (0.52 - s.mouth / 100) * 9)
        for (let c = k; c < k + 3; c++) {
          const parted = lerp(open[c + openOffset], grin[c + grinOffset], teeth)
          const lip = lerp(lerp(smile[c], kiss[c], purse), parted, jaw)
          out[c] = lerp(lerp(base[c], lip, amount), scrunch[c], wrinkle * (1 - amount))
        }
      } else {
        const blink = smooth(region === 1 ? s.blink : s.wink, 36, 85)
        const iris = samples[n + 5]
        const u = -sx * iris,
          v = sy * iris
        const delta = 4 * (floor(v) * width + floor(u))
        for (let c = k; c < k + 3; c++) {
          const q = c + delta
          let color = sample(q, rise)
          if (iris && (sx || sy)) {
            const a = q + width * 4
            color = lerp(
              lerp(color, sample(q + 4, rise), u - floor(u)),
              lerp(sample(a, rise), sample(a + 4, rise), u - floor(u)),
              v - floor(v),
            )
          }
          const eye = lerp(color, lids[c], blink)
          out[c] = lerp(lerp(base[c], eye, mask), scrunch[c], wrinkle * (1 - blink))
        }
      }
    }
    ctx.putImageData(patch, left, top)
    map.needsUpdate = true
  }
}
