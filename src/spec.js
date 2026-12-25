// Finished garment dimensions in centimetres. A drafted garment keeps its size on other bodies.
export const blocks = { 6: 'Shirt', 2: 'Dress', 4: 'Skirt' }
export const names = {
  chest: ['Chest', 65, 185],
  waist: ['Waist', 48, 185],
  hips: ['Hip', 70, 195],
  length: ['Length', 33, 96],
  hem: ['Hem sweep', 60, 390],
  sleeve: ['Sleeve length', 14, 72],
  cuff: ['Sleeve opening', 15, 80],
  spread: ['Cap spread', 0, 16],
  opening: ['Shoulder opening', 0, 10],
  drop: ['Right side drop', 0, 28],
}
export const styles = {
  shape: ['Sleeves', 'Straight', 'Puff', 'Bishop', 'Bell', 'Split cap'],
  placement: ['Sleeved side', 'Both', 'Left', 'Right'],
  neck: ['Neckline', 'Crew', 'Stand', 'Point collar'],
  front: ['Front', 'Plain', 'Buttoned'],
  fall: ['Skirt', 'Smooth', 'Pleated'],
}
export const round = (x) => Math.round(x * 10) / 10
export const blockFor = (s) => ([2, 4].includes(s.garment) ? s.garment : 6)
export const splitCap = 4
export const capDefaults = { spread: 6, opening: 7, placement: 0 }
export function fields(g, d) {
  const extra = d?.shape === splitCap ? ['spread', 'opening'] : []
  const body = ['chest', 'waist', 'length', 'hem', 'sleeve', 'cuff']
  return g === 6
    ? [...body, ...extra]
    : g === 4
      ? ['waist', 'hips', 'length', 'hem', 'drop']
      : ['chest', 'waist', 'hips', 'length', 'hem', 'drop', 'sleeve', 'cuff', ...extra]
}
export function details(g, d) {
  const extra = d?.shape === splitCap ? ['placement'] : []
  return g === 6
    ? ['shape', 'neck', 'front', ...extra]
    : g === 4
      ? ['fall']
      : ['shape', 'neck', 'front', 'fall', ...extra]
}
export function limits(g, k) {
  if (k === 'length') return g === 6 ? [45, 82] : g === 2 ? [71, 134] : [33, 96]
  if (k === 'hem' && g === 6) return [64, 200]
  return names[k].slice(1)
}
export function checkDraft(g, d) {
  if (!Object.hasOwn(blocks, g) || typeof d !== 'object' || !d)
    throw Error('Choose a shirt, dress or skirt.')
  if (d.shape === splitCap) d = { ...capDefaults, ...d }
  const spec = {}
  for (const k of fields(g, d)) {
    const [lo, hi] = limits(g, k)
    if (!Number.isFinite(d[k]) || d[k] < lo || d[k] > hi)
      throw Error(names[k][0] + ' must be ' + lo + ' to ' + hi + ' cm.')
    spec[k] = round(d[k])
  }
  for (const k of details(g, d)) {
    if (!Number.isInteger(d[k]) || !styles[k][d[k] + 1] || d[k] < 0)
      throw Error('Choose a valid ' + styles[k][0].toLowerCase() + '.')
    spec[k] = d[k]
  }
  return spec
}
export function draftFor(s, g = blockFor(s)) {
  if (s.draft && s.garment === g) return { ...s.draft }
  const same = s.garment === g
  const waist = (same && s.patternWaist) || s.waist + (same ? s.ease : g === 6 ? 15 : 5)
  const hips = s.hips + (same ? s.ease : 7)
  const length = same ? s.length : g === 4 ? 62 : g === 2 ? 78 : 24
  const sleeve = same ? round(((s.sleeve / 100) * 56.6 * s.height) / 176) : 54
  const values = {
    chest: s.chest + (same ? s.ease + 2 : 12),
    waist,
    hips,
    length: length + (g === 4 ? 0 : 38),
    hem:
      g === 6
        ? s.hips + 12
        : round(Math.max(hips + 10, waist + (1.64 * length * (same ? s.flare : 94)) / 100)),
    sleeve,
    cuff: sleeve < 35 ? 35 : 23,
    drop: 0,
    shape: 0,
    neck: g === 6 && !same ? 2 : 0,
    front: g === 6 && !same ? 1 : 0,
    fall: same ? 1 : 0,
  }
  for (const k of fields(g)) {
    const [lo, hi] = limits(g, k)
    values[k] = Math.min(hi, Math.max(lo, values[k]))
  }
  return checkDraft(g, values)
}
export function patchFor(g, values) {
  const draft = checkDraft(g, values)
  return {
    garment: g,
    draft,
    length: Math.max(12, Math.round(draft.length - (g === 4 ? 0 : 38))),
    patternWaist: 0,
  }
}
export const describe = (k, n) => (styles[k] ? styles[k][n + 1] : n + ' cm')
export function checks(s, d) {
  const warnings = []
  for (const k of ['chest', 'waist', 'hips'])
    if (d[k] < s[k])
      warnings.push(names[k][0] + ' is ' + round(s[k] - d[k]) + ' cm smaller than the body.')
  if (d.hem < (d.hips || d.waist)) warnings.push('Check movement at the narrow hem.')
  if (d.sleeve > (56.6 * s.height) / 176)
    warnings.push('Sleeve extends past the wrist. Preview stops at the hand.')
  if (d.drop + d.length - (d.chest ? 38 : 0) > s.height * 0.56)
    warnings.push('Check floor clearance on the long side.')
  if (d.shape === 2) warnings.push('Gather the lower sleeve into the cuff.')
  if (d.shape === 1) warnings.push('Ease the extra volume into the sleeve cap.')
  if (d.shape === splitCap) {
    if (d.spread > 10) warnings.push('Check the stand away from the shoulder on a sample.')
    if (d.sleeve - d.opening < 9)
      warnings.push('The opening leaves a short outer seam. Check the hem finish.')
    if (d.cuff < 30 && d.sleeve < 28) warnings.push('Check the opening around the upper arm.')
  }
  return warnings
}
// Limited, deterministic edits leave unsupported requests untouched.
export function edit(g, d, text) {
  const a = text
    .toLowerCase()
    .trim()
    .replace(/[.!]$/, '')
    .replace(/^(please |make (the )?|set (the )?)/, '')
  for (const k of details(g, d)) {
    const i = styles[k].findIndex(
      (name, i) =>
        i > 0 &&
        [
          name.toLowerCase(),
          name.toLowerCase() + ' sleeves',
          name.toLowerCase() + ' skirt',
          name.toLowerCase() + ' front',
        ].includes(a),
    )
    if (i > 0) return checkDraft(g, { ...d, [k]: i - 1 })
  }
  const m = a.match(
    /^(?:(double|halve|add|subtract|increase|reduce|shorten|lengthen|extend) )?(?:the )?(hem(?: sweep)?|sweep|waist|chest|hip[s]?|length|sleeve[s]?(?: length)?|(?:cap )?spread|(?:shoulder )?opening|cuff|drop)(?: (by |to )?([+\-]?\d+(?:\.\d+)?) *(cm|in|mm|%)?)?$/,
  )
  if (m) {
    const [, verb, label, how, v, unit] = m
    const k = label.endsWith('spread')
      ? 'spread'
      : label.endsWith('opening')
        ? 'opening'
        : label.startsWith('sleeve')
          ? 'sleeve'
          : label.startsWith('hip')
            ? 'hips'
            : label.startsWith('hem') || label === 'sweep'
              ? 'hem'
              : label
    let n = Number(v) * (unit === 'in' ? 2.54 : unit === 'mm' ? 0.1 : unit === '%' ? d[k] / 100 : 1)
    if (verb === 'double' && !v) n = 2 * d[k]
    else if (verb === 'halve' && !v) n = d[k] / 2
    else if (how !== 'to ' && (verb || how || /^[+-]/.test(v)))
      n = d[k] + n * (['subtract', 'shorten', 'reduce'].includes(verb) ? -1 : 1)
    if (k in d && Number.isFinite(n)) return checkDraft(g, { ...d, [k]: round(n) })
  }
  throw Error('Try “hem +10 cm”, “waist 82 cm” or a style name shown below.')
}
export function csvSpec(g, d, fabric, color) {
  return [
    ['Garment', blocks[g]],
    ['Fabric', fabric],
    ['Color', color],
    ...details(g, d).map((k) => [styles[k][0], describe(k, d[k])]),
    ['Measurement', 'Value (cm)'],
    ...fields(g, d).map((k) => [names[k][0], d[k]]),
  ]
    .map((row) => row.join(','))
    .join('\r\n')
}
