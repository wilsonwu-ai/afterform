import { portraitHair } from './portrait-hair.js'
import { animateSkin, prepareSkin, expressionMaps } from './portrait-skin.js'
import { portraitRig } from './portrait-rig.js'
import { fitPortrait } from './portrait-fit.js'
import { people } from './look.js'
import * as T from 'three'

// Three studio views, calibrated on a common 700 px wide contact sheet.
// The anchors are crown, eyes, tip of nose, mouth, chin, base of neck.
// Contours are [front y, front radius, profile rear, profile front, rear radius].
// They exclude the background, clothing, and loose strands crossing the silhouette.
const subjects = [
  {
    name: 'mina',
    front: 122,
    axis: 338,
    rear: 581,
    mm: 1.23,
    f: [10, 111, 146, 168, 201, 233],
    p: [9, 108, 139, 164, 200, 232],
    b: [9, 111, 146, 168, 201, 232],
    contour: [
      [10, 0, 338, 338, 0],
      [14, 18, 310, 361, 22],
      [25, 37, 287, 391, 40],
      [46, 56, 268, 416, 60],
      [70, 69, 256, 430, 72],
      [87, 75, 252, 433, 77],
      [96, 77, 250, 425, 80],
      [108, 80, 248, 426, 82],
      [122, 83, 246, 433, 85],
      [140, 86, 246, 444, 88],
      [146, 86, 246, 444, 88],
      [152, 87, 246, 434, 88],
      [160, 87, 246, 436, 88],
      [165, 86, 247, 436, 87],
      [171, 85, 248, 434, 86],
      [178, 82, 250, 429, 84],
      [188, 77, 254, 429, 80],
      [195, 70, 259, 426, 75],
      [198, 55, 266, 420, 70],
      [201, 40, 284, 405, 64],
      [205, 39, 302, 384, 43],
      [219, 41, 299, 377, 44],
      [233, 52, 292, 375, 53],
    ],
  },
  {
    name: 'idris',
    front: 118,
    axis: 342,
    rear: 586,
    mm: 1.2,
    f: [9, 112, 139, 160, 206, 232],
    p: [7, 111, 133, 155, 205, 229],
    b: [8, 112, 139, 160, 205, 232],
    contour: [
      [9, 0, 334, 334, 0],
      [13, 27, 304, 369, 30],
      [24, 47, 280, 401, 46],
      [40, 65, 263, 414, 64],
      [54, 70, 257, 417, 72],
      [63, 68, 254, 412, 69],
      [82, 61, 253, 419, 64],
      [96, 57, 258, 424, 60],
      [105, 55, 261, 422, 56],
      [112, 54, 265, 426, 55],
      [120, 55, 269, 434, 56],
      [131, 60, 275, 443, 61],
      [139, 61, 279, 443, 63],
      [145, 61, 282, 435, 62],
      [153, 59, 285, 440, 60],
      [160, 56, 287, 440, 56],
      [166, 51, 290, 439, 52],
      [176, 50, 293, 437, 50],
      [184, 47, 294, 440, 49],
      [195, 42, 294, 438, 48],
      [202, 34, 294, 432, 48],
      [206, 26, 293, 414, 48],
      [211, 24, 293, 390, 48],
      [219, 24, 290, 386, 49],
      [232, 28, 284, 381, 55],
    ],
  },
  {
    name: 'rowan',
    front: 120,
    axis: 340,
    rear: 582,
    mm: 1.24,
    f: [8, 108, 142, 163, 196, 235],
    p: [8, 105, 134, 159, 195, 234],
    b: [9, 108, 142, 163, 196, 235],
    contour: [
      [8, 0, 340, 340, 0],
      [12, 24, 312, 368, 20],
      [22, 44, 289, 399, 41],
      [36, 57, 275, 425, 57],
      [55, 68, 264, 429, 68],
      [78, 73, 259, 429, 75],
      [91, 78, 258, 432, 78],
      [102, 78, 259, 430, 80],
      [108, 79, 257, 430, 80],
      [116, 78, 248, 434, 79],
      [127, 72, 246, 440, 75],
      [136, 63, 244, 445, 66],
      [142, 57, 244, 445, 59],
      [147, 53, 246, 434, 51],
      [153, 50, 251, 433, 47],
      [161, 48, 250, 435, 45],
      [164, 47, 250, 434, 44],
      [170, 45, 253, 432, 44],
      [176, 41, 260, 429, 43],
      [185, 33, 275, 431, 41],
      [191, 26, 299, 428, 41],
      [196, 19, 301, 415, 41],
      [201, 18, 300, 386, 41],
      [215, 19, 297, 379, 43],
      [235, 23, 290, 372, 53],
    ],
  },
  {
    name: 'leon',
    front: 118,
    axis: 343,
    rear: 588,
    mm: 1.18,
    f: [9, 111, 142, 169, 210, 232],
    p: [9, 105, 132, 158, 199, 228],
    b: [10, 111, 142, 169, 209, 232],
    contour: [
      [9, 0, 337, 337, 0],
      [14, 29, 308, 376, 30],
      [28, 53, 280, 412, 52],
      [47, 68, 265, 420, 68],
      [68, 75, 258, 420, 74],
      [88, 78, 255, 429, 78],
      [100, 78, 256, 434, 78],
      [111, 76, 256, 433, 76],
      [123, 69, 258, 441, 69],
      [135, 68, 260, 452, 68],
      [142, 66, 265, 453, 67],
      [148, 64, 269, 441, 64],
      [155, 59, 274, 440, 58],
      [164, 55, 279, 441, 54],
      [169, 54, 281, 441, 53],
      [175, 53, 284, 439, 51],
      [183, 51, 287, 438, 50],
      [194, 44, 291, 442, 49],
      [204, 34, 295, 438, 49],
      [210, 23, 295, 416, 49],
      [214, 24, 294, 398, 50],
      [222, 24, 291, 395, 53],
      [232, 27, 286, 390, 57],
    ],
  },
]

const { sin, cos, abs, exp, PI, max, min } = Math
const { lerp, clamp, smoothstep: smooth } = T.MathUtils
const bell = (x) => exp(-x * x)
const heights = [0.126, 0, -0.039, -0.063, -0.104, -0.18]
const C = 168,
  R = 152,
  W = 1680,
  H = 912
const sheets = new Map()
export const studioPath = (name) => import.meta.env.BASE_URL + 'studio/' + name + '.webp'
export function studioImage(name) {
  if (!sheets.has(name)) {
    const img = new Image()
    img.src = studioPath(name)
    sheets.set(
      name,
      img
        .decode()
        .then(() => {
          const canvas = document.createElement('canvas')
          canvas.width = img.width
          canvas.height = img.height
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0)
          return {
            data: ctx.getImageData(0, 0, img.width, img.height).data,
            width: img.width,
            height: img.height,
          }
        })
        .catch(() => {
          sheets.delete(name)
          return null
        }),
    )
  }
  return sheets.get(name)
}

function row(s, t) {
  const y = lerp(heights[0], heights.at(-1), t)
  let k = 1
  while (k < 5 && y < heights[k]) k++
  const f = (y - heights[k - 1]) / (heights[k] - heights[k - 1])
  const align = (arr) => lerp(arr[k - 1], arr[k], f)
  const fy = align(s.f),
    py = align(s.p),
    by = align(s.b)
  const rows = s.contour
  let i = 1
  while (i < rows.length - 1 && fy > rows[i][0]) i++
  const a = rows[i - 1],
    b = rows[i]
  const at = (j) => {
    const before = rows[max(0, i - 2)],
      after = rows[min(rows.length - 1, i + 1)]
    const dt = b[0] - a[0],
      u = (fy - a[0]) / dt
    const start = ((b[j] - before[j]) * dt) / (b[0] - before[0])
    const end = ((after[j] - a[j]) * dt) / (after[0] - a[0])
    return lerp(a[j], b[j], u * u * (3 - 2 * u)) + u * (1 - u) * ((1 - u) * start - u * end)
  }
  const front = at(1),
    back = at(4),
    lo = at(2),
    hi = at(3)
  const m = s.mm / 1000
  const hood = s.name === 'mina'
  const female = hood || s.name === 'rowan'
  const neck = smooth(-y, 0.075, 0.112)
  const base = female ? 0.044 : 0.052
  const soften = (x, b) => 0.5 * (b + x - Math.sqrt((x - b) ** 2 + 42))
  const w = max(
    0,
    s.name === 'rowan'
      ? soften(front, 64 + 8 * bell((fy - 78) / 42) - 7 * smooth(fy, 105, 143))
      : hood
        ? front * (1 - 0.088 * smooth(fy, 75, 152))
        : s.name === 'leon'
          ? soften(front, 64 + 8 * bell((fy - 77) / 41) - 5 * smooth(fy, 90, 162))
          : soften(front, 55 + 15 * bell((fy - 52) / 32)),
  )
  const wave = s.name === 'rowan'
  const jawWidth = wave ? 0.004 * bell((y + 0.066) / 0.034) : 0
  const width = lerp(w * m + jawWidth, base + 0.013 * smooth(-y, 0.125, 0.18), neck)
  const forehead = lerp((lo + hi) / 2, s.axis, smooth(fy, s.f[0] + 5, s.f[0] + 80))
  const center = lerp(forehead, s.axis - 5, neck)
  const tip = lerp(hi, s.axis + (female ? 34 : 40), smooth(-y, 0.099, 0.113))
  const nose =
    (0.006 * bell((y + 0.012) / 0.023) + 0.017 * bell((y + 0.034) / 0.014)) * (hood ? 0.86 : 1)
  return { y, fy, py, by, front: w, back, lo, hi, width, center, tip, nose, neck, m }
}

// Project each ring across the three aligned views. Use the side for the
// nose silhouette, while retaining the frontal image across both eyes.
function sample(s, r, a, out) {
  const u = sin(a),
    q = cos(a),
    f = max(0, q),
    x = r.width * u
  const face = smooth(r.fy, 52, 98) * (1 - r.neck)
  const jaw = smooth(-r.y, 0.035, 0.108) * (1 - r.neck)
  const bob = s.name === 'mina'
  const hair = bob ? smooth(abs(a), 0.57, 1.2) * face : 0
  const z0 = (r.center - s.axis) * r.m
  const fore = (r.tip - r.center) * r.m
  const bridge = smooth(-r.y, 0.005, 0.028) * (1 - smooth(-r.y, 0.037, 0.054))
  const nostril = max(0, r.hi - (s.name === 'leon' ? 432 : s.name === 'idris' ? 425 : 428)) * r.m
  const nose = lerp(r.nose, nostril, bridge) * (1 - bell(x / 0.014))
  const eyes = 0.006 * bell((abs(x) - 0.032) / 0.019) * bell(r.y / 0.012)
  const cheek = 0.005 * bell((abs(x) - 0.047) / 0.022) * bell((r.y + 0.024) / 0.025)
  const jawline = 0.018 * jaw * (1 - f) * smooth(f, 0, 0.5)

  const z =
    q > 0
      ? z0 + (fore - nose - eyes + cheek) * q + 0.009 * face * (1 - q) * q + hair * 0.009 - jawline
      : z0 + (r.center - r.lo) * r.m * q
  const ear = bell((z + 0.002) / 0.016) * bell((r.y + 0.026) / 0.023)
  const noise =
    0.5 * sin(a * 21 + r.y * 31) + 0.25 * sin(45 * a + 47 * r.y) + 0.25 * sin(64 * a - 60 * r.y)
  const fringe =
    (s.name === 'idris' ? 0.005 : 0.0028) *
    noise *
    smooth(r.y, 0.016, 0.078) *
    (1 - smooth(r.y, 0.11, 0.126))
  const wave = s.name === 'rowan'
  const temple = wave
    ? (0.009 + 0.002 * noise) * bell((r.y - 0.006) / 0.033) * smooth(abs(u), 0.53, 1)
    : 0
  out.x = x + (bob ? 0 : Math.sign(x) * (wave ? 0.007 : 0.011) * ear) + u * (fringe + temple)
  // Extend the base inside low necklines even at maximum stature.
  out.y = r.y - 0.025 * smooth(-r.y, 0.15, 0.18)
  out.z = z - 0.007 * face * f + q * fringe
  out.px = s.axis + z / r.m
  out.n = bob ? smooth(abs(a), 0.97, 1.32) : smooth(abs(a), wave ? 0.89 : 0.76, 1.28)
  if (bob)
    out.px = lerp(
      out.px,
      342 + 32 * (1.32 - abs(a)),
      smooth(abs(a), 0.85, 1.16) * face * smooth(1.75 - abs(a), 0, 0.48),
    )
  out.b = smooth(abs(a), 1.99, 2.64)
  out.u = u
}

function atlas(s, sheet, gain = null, uploaded = false) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(W, H),
    src = sheet.data
  const scale = sheet.width / 700
  function idx(x, y) {
    let j = 4 * (Math.round(x * scale) + Math.round(y * scale) * sheet.width)
    if (y < 52) {
      while (src[j + 1] > (s.name === 'idris' ? 118 : 201) && y++ < 52) j += sheet.width * 4
    } else if (src[j + 1] > 218 && (!uploaded || x > 233)) {
      for (let k = 0; k < 42 && src[j + 1] > 218; k++)
        j += x < (x < 233 ? s.front : x > 466 ? s.rear : s.axis) ? 4 : -4
    }
    return j
  }
  const pt = {}
  for (let j = 0; j < H; j++) {
    const r = row(s, (j + 0.5) / H)
    for (let i = 0; i < W; i++) {
      sample(s, r, ((i + 0.5) / W - 0.5) * PI * 2, pt)
      const front = idx(s.front + pt.u * r.front, r.fy)
      const side = idx(clamp(pt.px, r.lo + 3, r.hi - 3), r.py)
      const back = idx(s.rear - pt.u * r.back, r.by)
      const light =
        1 -
        0.38 *
          r.neck *
          bell((r.y + 0.111 - 0.018 * pt.u * pt.u) / 0.023) *
          max(0, cos((i / W - 0.5) * PI * 2))
      const offset = 4 * (j * W + i)
      const skin = gain
        ? smooth(-r.y, -0.066, -0.03) * (1 - smooth(abs(i / W - 0.5), 0.1, 0.22) * (1 - r.neck))
        : 0
      for (let c = 0; c < 3; c++) {
        const tone = gain ? lerp(1, gain[c], skin) : 1
        const frontTone = uploaded ? lerp(1, tone, max(r.neck, pt.n)) : tone
        pixels.data[offset + c] =
          light *
          lerp(
            lerp(src[front + c] * frontTone, src[side + c] * tone, pt.n),
            src[back + c] * tone,
            pt.b,
          )
      }
      pixels.data[offset + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return { canvas }
}

const captures = new Map()
async function prepare(index) {
  const s = subjects[index]
  const sheet = await studioImage(s.name)
  if (!sheet) return null
  if (captures.has(index)) return captures.get(index)
  const positions = [],
    uv = [],
    faces = [],
    pt = {}
  for (let j = 0; j <= R; j++) {
    const r = row(s, j / R)
    for (let i = 0; i <= C; i++) {
      sample(s, r, (i / C - 0.5) * PI * 2, pt)
      positions.push(pt.x, pt.y, pt.z)
      uv.push(i / C, 1 - j / R)
      const a = j * (C + 1) + i,
        b = a + C + 1
      if (j < R && i < C) faces.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(faces)
  const data = { ...atlas(s, sheet), geo, scale: sheet.width / 700 }
  captures.set(index, data)
  return data
}

// Only one fitted upload is retained for repeated garment edits. Keep it
// separate from the four public templates and release it on model changes.
let fitted
async function skinMap(s, portrait, base) {
  const normal = people[s.face][5]
  if (!portrait && s.skin === normal) {
    fitted = null
    return base.canvas
  }
  if (fitted && fitted.portrait === s.portrait && fitted.skin === s.skin && fitted.face === s.face)
    return fitted.canvas
  const subject = subjects[s.face]
  let sheet = await studioImage(subject.name)
  if (portrait) sheet = await fitPortrait(s.face, sheet, portrait, s.scan)
  const gain = [1, 3, 5].map((k) =>
    clamp(parseInt(s.skin.slice(k, k + 2), 16) / parseInt(normal.slice(k, k + 2), 16), 0.36, 2),
  )
  const { canvas } = atlas(subject, sheet, gain, !!portrait)
  fitted = { portrait: s.portrait, skin: s.skin, face: s.face, canvas, gain }
  return canvas
}
export async function captureHead(root, s, portrait) {
  const data = await prepare(s.face)
  if (!data) return null
  const head = new T.Group()
  head.name = 'Studio portrait'
  head.position.set(0, 0.548, 0.003)
  root.add(head)
  const geometry = data.geo.clone()
  const source = await skinMap(s, portrait, data)
  const map = new T.CanvasTexture(source)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mat = new T.MeshStandardMaterial({
    map,
    color: 0x909090,
    roughness: 0.91,
    emissiveMap: map,
    emissive: 0xdcdcdc,
    side: T.DoubleSide,
  })
  const model = new T.Mesh(geometry, mat)
  model.castShadow = true
  model.name = 'Multiview portrait'
  head.add(model)
  const subject = subjects[s.face]
  const hair = portraitHair(s.face, (y, a) => {
    const pt = {}
    sample(subject, row(subject, (0.126 - y) / 0.306), a, pt)
    return new T.Vector3(pt.x, pt.y, pt.z)
  })
  head.add(hair)
  const pose = portraitRig(geometry, data.geo.attributes.position.array, hair)
  let texture
  if (!portrait) {
    const refs = await expressionMaps(s.face, subject.name, studioImage)
    if (refs) {
      const cache = source === data.canvas ? data : fitted?.canvas === source ? fitted : null
      const prepared =
        cache?.skin ||
        prepareSkin(
          refs,
          source,
          subject,
          Array.from({ length: H }, (_, j) => row(subject, (j + 0.5) / H)),
          data.scale,
          cache?.gain,
        )
      if (cache && cache.canvas === source) cache.skin = prepared
      texture = animateSkin(map, source, prepared)
    }
  }
  head.express = (state) => {
    pose(state)
    texture?.(state)
  }
  head.express(s)
  head.capture = { geometry, map, subject: s.face, cols: C, rows: R }
  return head
}
