import { neutral, faceRanges, faceKeys } from './performance.js'
import { checkDraft, round } from './spec.js'
import { poses } from './figure.js'
import { views } from './photo.js'
export const people = [
  ['Mina', 163, 86, 67, 93, '#dba582'],
  ['Idris', 188, 108, 87, 102, '#774935'],
  ['Rowan', 175, 94, 76, 107, '#ebbc9f'],
  ['Leon', 180, 102, 95, 104, '#c18d6d'],
]
export const designs = [
  ['Signal anorak', '#d64325', 1, 9],
  ['Midnight suit', '#252e44', 3, 6],
  ['Olive pleats', '#626234', 0, 5],
  ['Belted trench', '#b58a60', 2, 12],
  ['Pleated skirt', '#633446', 2, 4],
  ['Quilted jacket', '#47657b', 1, 13],
  ['Studio tee', '#e2d8c8', 4, 7],
]
export const textiles = [
  ['Silk', 'Light and fluid. Fine folds move easily.', 1, 0.34],
  ['Shell', 'Light and crisp. Holds a fuller shape.', 0.65, 0.43],
  ['Cotton', 'Structured with soft, rounded creases.', 0.54, 0.84],
  ['Wool', 'Dense and matte. Settles close to the body.', 0.29, 0.99],
  ['Jersey', 'Soft and flexible. Falls in longer folds.', 0.78, 0.79],
  ['Denim', 'Firm and heavy. Keeps a defined outline.', 0.17, 0.94],
]
export const avatarKeys = [
  'avatar',
  'face',
  'height',
  'chest',
  'waist',
  'hips',
  'skin',
  'portrait',
  'scan',
  'realism',
  'hair',
  'hairColor',
  'jaw',
  'shoulders',
  ...faceKeys,
]
export const garmentKeys = [
  'garment',
  'fabric',
  'color',
  'ease',
  'length',
  'flare',
  'print',
  'tile',
  'sleeve',
  'folds',
  'patternWaist',
  'draft',
  'stiffness',
]
export function pick(obj, keys) {
  return Object.fromEntries(keys.map((k) => [k, obj[k]]))
}
export function person(i) {
  const [, height, chest, waist, hips, skin] = people[i]
  return {
    avatar: i,
    face: i,
    height,
    chest,
    waist,
    hips,
    skin,
    portrait: null,
    scan: null,
    realism: 1,
    hair: i,
    hairColor: ['#251a18', '#201817', '#844121', '#a29a91'][i],
    jaw: 100,
    shoulders: 100,
    ...neutral,
  }
}
export function design(i) {
  const [, color, fabric, ease] = designs[i]
  return {
    garment: i,
    color,
    fabric,
    ease,
    length: [20, 26, 79, 55, 52, 23, 17][i],
    flare: 80,
    print: null,
    tile: 2,
    sleeve: i === 6 ? 43 : 100,
    folds: 62,
    patternWaist: 0,
    draft: null,
    stiffness: 35,
  }
}
export function fresh() {
  return {
    ...person(0),
    ...design(2),
    pose: 0,
    wind: 20,
    angle: 0,
    light: 0,
    grip: 24,
    room: 1,
    study: 0,
    fingers: null,
  }
}
export const ranges = {
  stiffness: [0, 100],
  study: [0, 2],
  ...faceRanges,
  avatar: [0, 3],
  realism: [0, 1],
  hair: [0, 3],
  room: [0, 2],
  jaw: [88, 112],
  shoulders: [88, 112],
  face: [0, 3],
  height: [145, 205],
  chest: [70, 145],
  waist: [55, 145],
  hips: [74, 152],
  garment: [0, designs.length - 1],
  fabric: [0, textiles.length - 1],
  ease: [0, 25],
  length: [12, 96],
  flare: [15, 145],
  tile: [1, 9],
  sleeve: [32, 100],
  folds: [0, 100],
  patternWaist: [0, 170],
  pose: [0, poses.length - 1],
  wind: [0, 100],
  angle: [0, views.length],
  light: [0, 3],
  grip: [0, 100],
}
export function validate(input) {
  if (!input || typeof input !== 'object') throw Error('Choose a saved Afterform look.')
  const look = fresh()
  for (const [key, [min, max]] of Object.entries(ranges)) {
    if (key in input) {
      if (!Number.isInteger(input[key]) || input[key] < min || input[key] > max)
        throw Error('Invalid ' + key + ' setting.')
      look[key] = input[key]
    }
  }
  if (input.smileRight == null) look.smileRight = look.smile
  if (input.browRight == null) look.browRight = look.brow
  if (
    Array.isArray(input.fingers) &&
    input.fingers.length === 5 &&
    input.fingers.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
  )
    look.fingers = [...input.fingers]
  if (input.draft != null) look.draft = checkDraft(look.garment, input.draft)
  if (input.hair == null) look.hair = look.face
  look.hairColor = person(look.hair).hairColor
  for (const key of ['skin', 'color', 'hairColor'])
    if (typeof input[key] === 'string' && /^#[a-f0-9]{6}$/i.test(input[key])) look[key] = input[key]
  for (const key of ['print', 'portrait'])
    if (input[key]) {
      if (
        typeof input[key] !== 'string' ||
        input[key].length > 380000 ||
        !/^data:image\/(webp|jpeg|png);base64,[0-9a-zA-Z+/]+=*$/.test(input[key])
      )
        throw Error('Use a smaller image.')
      look[key] = input[key]
    }
  if (
    input.realism == null &&
    (look.hair !== look.face || look.hairColor !== person(look.hair).hairColor)
  )
    look.realism = 0
  if (look.portrait) {
    const points = input.scan?.points
    if (
      !Array.isArray(points) ||
      points.length !== 468 ||
      !points.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 3 &&
          p.every((x) => Number.isFinite(x) && Math.abs(x) < 3),
      ) ||
      Math.abs(points[454][0] - points[234][0]) < 0.15
    )
      throw Error('Invalid face landmarks.')
    const expressions = Object.fromEntries(
      Object.entries(input.scan.expressions ?? {})
        .filter(([name, v]) => /^\w{1,35}$/.test(name) && Number.isFinite(v))
        .slice(0, 52),
    )
    look.scan = { points, expressions }
  }
  return look
}
export function fromPattern(data) {
  const rows = data
    .trim()
    .split(/\r?\n/)
    .map((x) => x.trim())
  const panels = []
  let panel
  for (let i = 0; i < rows.length; i += 2) {
    const tag = rows[i],
      v = rows[i + 1]
    if (tag === '0') {
      panel = null
      if (v === 'LWPOLYLINE') {
        panel = []
        panels.push(panel)
      }
    } else if (panel && tag === '10' && rows[i + 2] === '20')
      panel.push([Number(v), Number(rows[i + 3])])
  }
  const invalid = () => {
    throw Error('Use two matching trapezoids in mm, like the Afterform skirt DXF.')
  }
  if (panels.length !== 2) invalid()
  const dimensions = panels.map((p) => {
    if (p.length !== 4 || p.flat().some((n) => !Number.isFinite(n))) invalid()
    p.sort((a, b) => b[1] - a[1] || a[0] - b[0])
    const [a, b, c, d] = p
    if (a[1] !== b[1] || c[1] !== d[1] || Math.abs(a[0] + b[0] - c[0] - d[0]) > 0.5) invalid()
    return [b[0] - a[0], d[0] - c[0], a[1] - c[1]]
  })
  if (dimensions[0].some((x, i) => Math.abs(x - dimensions[1][i]) > 0.5)) invalid()
  const [top, bottom, long] = dimensions[0]
  const length = Math.round(long / 10),
    flare = Math.round((100 * (bottom - top)) / (0.82 * long)),
    patternWaist = Math.round(top / 5)
  if (
    length < 33 ||
    length > 94 ||
    flare < 15 ||
    flare > 145 ||
    patternWaist < 55 ||
    patternWaist > 170
  )
    invalid()
  return { ...design(4), length, flare, patternWaist }
}
export const skirt = (g) => [2, 4].includes(g)
export function fitNotes(s) {
  const room = s.draft
    ? round(s.draft.waist - s.waist)
    : s.patternWaist
      ? s.patternWaist - s.waist
      : s.ease
  return {
    room,
    waist: round(s.waist + room),
    description:
      room < 0
        ? 'Pattern smaller than waist'
        : room <= 3
          ? 'Close fit'
          : room <= 9
            ? 'Regular fit'
            : 'Relaxed fit',
  }
}
