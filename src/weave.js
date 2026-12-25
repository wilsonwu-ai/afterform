import * as T from 'three'
import { studioImage } from './capture.js'

const swatches = new Map()
const { smoothstep: smooth } = T.MathUtils
const { sin, cos, PI, min, max } = Math

// Reproject the neutral material study into the UVs of the editable panels.
// A front/back repeat avoids a lighting discontinuity at the centre back.
function swatch(source, kind) {
  if (swatches.has(kind)) return swatches.get(kind)
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 768),
    h = (canvas.height = 512)
  const ctx = canvas.getContext('2d'),
    pixels = ctx.createImageData(w, h)
  const scale = source.width / 700
  const sleeve = kind === 'sleeve',
    skirt = kind === 'skirt',
    pants = kind === 'leg',
    tee = kind === 'tee'
  for (let j = 0; j < h; j++) {
    const t = j / (h - 1)
    const mid = sleeve ? 88 - 34 * t ** 1.5 : skirt ? 519 : pants ? 489 : 178
    const span = sleeve
      ? 12 + 4 * sin(PI * t)
      : skirt
        ? 43 + 70 * t
        : pants
          ? 18
          : tee
            ? 65 + 4 * t
            : 53 + 8 * cos(PI * 2 * t)
    const y = sleeve
      ? 64 + 252 * t
      : skirt
        ? 24 + 297 * t
        : pants
          ? 396 + 283 * t
          : tee
            ? 399 + 258 * t
            : 44 + 226 * t
    for (let i = 0; i < w; i++) {
      const a = 2 * PI * (i / w - 0.5),
        u = sin(a)
      const x = mid + span * u
      const sample = source.data[4 * (Math.round(y * scale) * source.width + Math.round(x * scale))]
      const diff = (sample - (tee ? 164 : pants ? 98 : 166)) / (pants ? 110 : 172)
      const grain = sin(a * 374) * 0.009 + cos(j * 2.4) * 0.011 + sin(j * 141 + i * 781) * 0.011
      const edges = skirt
        ? 1 - 0.16 * (1 - smooth(t, 0, 0.15))
        : sleeve
          ? 1 - 0.1 * (1 - smooth(t, 0, 0.18))
          : pants
            ? 1 - 0.33 * (1 - smooth(t, 0, 0.22))
            : 1 - 0.18 * smooth(t, 0.84, 1)
      const sides = 1 - (tee || pants || sleeve ? 0.08 : 0.15) * u * u
      const base =
        (0.94 + max(-0.43, min(0.17, diff * (skirt ? 0.54 : 0.89))) + grain) * edges * sides
      const off = 4 * (j * w + i)
      pixels.data[off] = pixels.data[off + 1] = pixels.data[off + 2] = 255 * base
      pixels.data[off + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  swatches.set(kind, canvas)
  return canvas
}

export async function fabrics(enabled) {
  const sheet = enabled && (await studioImage('fabric'))
  return (mat, part) => {
    if (!sheet || mat.map) return mat
    const copy = mat.clone()
    const texture = new T.CanvasTexture(swatch(sheet, part))
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 4
    copy.map = texture
    copy.bumpMap = texture
    copy.bumpScale = part === 'skirt' ? 0.0007 : 0.00045
    return copy
  }
}
