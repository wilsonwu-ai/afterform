import { capPanels } from './cap.js'
import { colors } from './inspect.js'
import { round, splitCap } from './spec.js'
// All outlines use cm. Shapes show design lines, with no seam or hem allowances.
function pieces(g, d) {
  const result = []
  function add(id, label, key, w, h, path, marks = '') {
    result.push({ id, label, key, w, h, path, marks })
  }
  if (g !== 4) {
    const bodyLength = g === 6 ? d.length : 38,
      c = d.chest / 4,
      w = d.waist / 4,
      b = g === 6 ? d.hem / 4 : w
    const sh = Math.min(c - 1, 19 + c * 0.06),
      wide = Math.max(c, w, b)
    for (const front of [true, false]) {
      const button = front && d.front
      const depth = front ? (d.neck === 0 ? 8 : 5) : 2
      const bottom = bodyLength === 38 ? '' : ' L' + b + ' ' + bodyLength
      const path =
        'M0 ' +
        depth +
        ' Q6 ' +
        depth +
        ' 7 0 L' +
        sh +
        ' 4 Q' +
        (sh - 3) +
        ' 18 ' +
        c +
        ' 21 Q' +
        (c * 0.45 + w * 0.55) +
        ' 31 ' +
        w +
        ' 38' +
        bottom +
        ' H0 Z'
      const yoke =
        d.shape === splitCap
          ? ' M0 14 H' +
            (sh + (c - sh) * 0.55) +
            ' M' +
            (sh - 1) +
            ' 14 Q' +
            c * 0.54 +
            ' 23 ' +
            w * 0.64 +
            ' 38' +
            (g === 6 ? ' L' + b * 0.63 + ' ' + bodyLength : '')
          : ''
      add(
        front ? 'front' : 'back',
        front ? (button ? 'Front × 2' : 'Front · fold') : 'Back · fold',
        front ? 'chest' : 'waist',
        wide,
        bodyLength,
        path,
        (button ? 'M2 ' + depth + 'V' + bodyLength : 'M0 ' + depth + ' V' + bodyLength) + yoke,
      )
    }
    const top = (d.chest * 0.16 + 5) * (d.shape === 1 ? 1.42 : 1)
    const bottom = d.cuff * 0.5 * (d.shape === 2 ? 1.8 : d.shape === 3 ? 1.48 : 1)
    const x = Math.max(top, bottom),
      l = d.sleeve,
      h = Math.min(14, l * 0.42)
    const cap = d.shape === 1 ? 1.18 : 0.75
    if (d.shape === splitCap) result.push(...capPanels(d))
    else
      add(
        'sleeve',
        'Sleeve × 2',
        'sleeve',
        x * 2,
        l,
        'M' +
          (x - top) +
          ' ' +
          h +
          ' C' +
          (x - top * 0.52) +
          ' ' +
          h +
          ' ' +
          (x - top * cap) +
          ' 0 ' +
          x +
          ' 0 S' +
          (x + top * 0.52) +
          ' ' +
          h +
          ' ' +
          (x + top) +
          ' ' +
          h +
          ' L' +
          (x + bottom) +
          ' ' +
          l +
          ' H' +
          (x - bottom) +
          ' Z',
        'M' + x + ' 0 v2 M' + (x - bottom) + ' ' + (l - 2) + ' h' + bottom * 2,
      )
    if (d.shape === 2)
      add('cuff', 'Cuff × 2', 'cuff', d.cuff, 6, 'M0 0 h' + d.cuff + ' v6 H0Z', 'M0 3 H' + d.cuff)
    const neck = d.neck === 2 ? 8 : d.neck === 1 ? 5 : 2.5
    add(
      'neck',
      ['Neck band', 'Stand', 'Collar × 2'][d.neck],
      'neck',
      40,
      neck,
      'M0 0 H40 L' + (d.neck === 2 ? 37 : 40) + ' ' + neck + ' H' + (d.neck === 2 ? 3 : 0) + 'Z',
      'M20 0 v2',
    )
  }
  if (g !== 6) {
    const w = d.waist / 4,
      h = d.hips / 4,
      b = d.hem / 4,
      x = Math.max(w, h, b),
      l = d.length - (g === 2 ? 38 : 0)
    for (const front of [true, false]) {
      const a = l + (front ? d.drop : 0),
        z = l + (front ? 0 : d.drop)
      const edge =
        'M' +
        (x - w) +
        ' 0 H' +
        (x + w) +
        ' Q' +
        (x + h) +
        ' 9 ' +
        (x + h) +
        ' 18 L' +
        (x + b) +
        ' ' +
        z +
        ' Q' +
        x +
        ' ' +
        (l + d.drop / 2 + 1.6) +
        ' ' +
        (x - b) +
        ' ' +
        a +
        ' L' +
        (x - h) +
        ' 18 Q' +
        (x - h) +
        ' 9 ' +
        (x - w) +
        ' 0 Z'
      const pleats = d.fall
        ? Array.from(
            { length: 7 },
            (_, i) =>
              'M' +
              (x + ((i - 3) * w) / 4) +
              ' 0 L' +
              (x + ((i - 3) * b) / 4) +
              ' ' +
              (a + ((z - a) * (i + 1)) / 8),
          ).join(' ')
        : ''
      add(
        'skirt' + front,
        (g === 2 ? 'Skirt ' : '') + (front ? 'front' : 'back') + ' × 1',
        'hem',
        x * 2,
        l + d.drop + 2,
        edge,
        'M' + (x - h) + ' 18 h' + 2 * h + ' ' + pleats,
      )
    }
    if (g === 4)
      add(
        'belt',
        'Waistband',
        'waist',
        d.waist,
        6,
        'M0 0 H' + d.waist + ' V6 H0Z',
        'M0 3 H' + d.waist,
      )
  }
  return result
}
export function drawing(g, d, base, active, print = false, handles = false, focus = false) {
  const select = (d) => (focus && d.shape === splitCap ? capPanels(d) : pieces(g, d))
  const list = select(d),
    prev = base ? select(base) : []
  // Keep corresponding pieces aligned when comparing two revisions.
  const tiles = list.map((piece) => {
    const old = prev.find((p) => p.id === piece.id)
    return { piece, old, w: Math.max(piece.w, old?.w || 0), h: Math.max(piece.h, old?.h || 0) }
  })
  const pad = focus ? 8 : 12,
    maxW = Math.max(
      116,
      ...tiles.map((t) => t.w),
      g === 2 ? Math.min(244, 2 * tiles.at(-1).w + pad) : 0,
    )
  let x = 0,
    y = 0,
    row = 0,
    width = 0
  for (const t of tiles) {
    const pair =
      t.piece.id === 'capFront'
        ? (tiles.find((tile) => tile.piece.id === 'capBack')?.w || 0) + pad
        : 0
    if (x && (x + t.w + pair > maxW + 2 || t.piece.id === 'skirttrue')) {
      y += row + pad + 9
      x = 0
      row = 0
    }
    t.x = x
    t.y = y
    x += t.w + pad
    row = Math.max(row, t.h)
    width = Math.max(width, x - pad)
  }
  for (const t of tiles) {
    const end = tiles.filter((o) => o.y === t.y).at(-1)
    t.center = (width - end.x - end.w) / 2
  }
  const height = y + row + 12,
    sz = Math.max(3.2, Math.max(width, height) * 0.024)
  const svg = tiles
    .map(({ piece: p, old, x, y, w, h }, i) => {
      const cx = w / 2,
        selected = active === p.key || (p.grips && ['opening', 'spread'].includes(active))
      const changed = old && old.path !== p.path
      const arrow = Math.min(14, p.h * 0.36)
      // Each quarter-width guide controls a full circumference. Lengths are 1:1.
      const grip = (key, x, y, ratio = 0) =>
        handles
          ? '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="' +
            sz * 0.57 +
            '" data-grip="' +
            key +
            '" data-ratio="' +
            ratio +
            '" fill="#bc491e" stroke="white" stroke-width=".7"><title>Drag to adjust ' +
            key +
            '</title></circle>'
          : ''
      let points = ''
      if (p.id === 'front')
        points = grip('chest', d.chest / 4, 21, 4) + grip('waist', d.waist / 4, 38, 4)
      if (p.id === 'back' && g === 6)
        points = grip('length', p.w / 2, p.h) + grip('hem', d.hem / 4, p.h, 4)
      if (p.grips) points = p.grips.map((args) => grip(...args)).join('')
      if (p.id === 'sleeve') points = grip('sleeve', p.w / 2, p.h)
      if (p.id === 'skirttrue')
        points =
          grip('hem', p.w / 2 + d.hem / 4, p.h - d.drop - 2, 4) +
          grip('drop', p.w / 2 - d.hem / 4, p.h - 2)
      if (p.id === 'skirtfalse')
        points =
          grip('length', p.w / 2, p.h - 1 - d.drop / 2) +
          grip('hips', p.w / 2 + d.hips / 4, 18, 4) +
          (g === 4 ? grip('waist', p.w / 2 + d.waist / 4, 0, 4) : '')
      const font = Math.min(sz, (w + pad - 2) / (0.61 * p.label.length))
      return (
        '<g font-size="' +
        font +
        '" transform="translate(' +
        (x + tiles[i].center) +
        ' ' +
        y +
        ')" ' +
        (print
          ? ''
          : 'role="button" tabindex="0" data-piece="' +
            p.key +
            '" data-panel-id="' +
            p.id +
            '" data-tint="' +
            colors[p.id] +
            '"') +
        ' aria-label="' +
        p.label +
        '">' +
        '<g transform="translate(' +
        (w - p.w) / 2 +
        ' 0)"><path d="' +
        p.path +
        '" fill="' +
        (selected ? '#ffdcca' : '#f5eee0') +
        '" stroke="' +
        (selected ? '#a63e17' : '#51473c') +
        '" stroke-width=".48"/>' +
        '<path d="' +
        p.marks +
        '" stroke="#977c60" fill="none" stroke-width=".36" stroke-dasharray="1.4 1.2"/>' +
        points +
        '</g>' +
        (changed
          ? '<path transform="translate(' +
            (w - old.w) / 2 +
            ' 0)" d="' +
            old.path +
            '" stroke="#c24618" stroke-width=".58" stroke-dasharray="2 1.4" fill="none"/>'
          : '') +
        (p.h > 23 && !p.grips
          ? '<path d="M' +
            cx +
            ' ' +
            (p.h * 0.55 - arrow / 2) +
            ' l-1.5 3 m1.5 -3 l1.5 3 m-1.5 -3 v' +
            arrow +
            '" stroke="#76695d" stroke-width=".41" fill="none"/>'
          : '') +
        '<text text-anchor="middle" x="' +
        cx +
        '" y="' +
        (h + sz + 2) +
        '" fill="#392e26">' +
        p.label +
        '</text></g>'
      )
    })
    .join('')
  const viewW = round(width + 12),
    viewH = round(height + 12 + (print ? 12 : 0))
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 ' +
    viewW +
    ' ' +
    viewH +
    '" font-family="monospace" font-size="' +
    sz +
    '" ' +
    (print ? 'width="' + viewW + 'cm" height="' + viewH + 'cm"' : '') +
    '>' +
    svg +
    (print
      ? '<text y="' +
        (height + 6) +
        '" font-size="2.8">Afterform / Draft only / No allowances</text>'
      : '') +
    '</svg>'
  )
}
