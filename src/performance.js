// Keep the original left smile, brow and lid keys so older saves remain editable.
export const paired = {
  smile: 'smileRight',
  brow: 'browRight',
  wink: 'blink',
  squint: 'squintRight',
  wrinkle: 'wrinkleRight',
}
const signed = [-100, 100],
  unit = [0, 100]
export const faceRanges = {
  smile: signed,
  smileRight: signed,
  mouth: unit,
  pucker: unit,
  brow: signed,
  browRight: signed,
  wink: unit,
  blink: unit,
  squint: unit,
  squintRight: unit,
  wrinkle: unit,
  wrinkleRight: unit,
  gazeX: signed,
  gazeY: signed,
  yaw: [-32, 32],
  pitch: [-16, 16],
  roll: [-18, 18],
}
export const faceKeys = Object.keys(faceRanges)
export const neutral = Object.fromEntries(faceKeys.map((k) => [k, 0]))
function bilateral(values) {
  const result = { ...values }
  for (const [key, right] of Object.entries(paired)) if (key in values) result[right] = values[key]
  return result
}
export const moods = {
  Rest: {},
  Smile: { smile: 72, squint: 16, brow: 8 },
  Grin: { smile: 100, mouth: 43, squint: 33, brow: 14 },
  Open: { mouth: 92, brow: 76 },
  Round: { pucker: 47, mouth: 65, brow: 28 },
  Pucker: { pucker: 100 },
  Frown: { smile: -83, brow: -24 },
  Scrunch: { wrinkle: 100, squint: 64, brow: -38 },
  Squint: { squint: 85, brow: -18 },
  Raise: { brow: 92 },
  Knit: { brow: -85, wrinkle: 20 },
  Blink: { wink: 100 },
}
export const mood = (name) => bilateral({ ...neutral, ...moods[name] })
export const channels = {
  Face: {
    smile: 'Smile / frown',
    mouth: 'Jaw open',
    pucker: 'Pucker',
    brow: 'Brow lift',
    wink: 'Blink',
    squint: 'Squint',
    wrinkle: 'Nose wrinkle',
  },
  Gaze: { gazeX: 'Left / right', gazeY: 'Down / up' },
  Head: { yaw: 'Turn', pitch: 'Nod', roll: 'Tilt' },
}
