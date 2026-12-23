// Two trapezoidal skirt panels on AAMA layer 1. All measurements are in mm.
export function panels(length, flare) {
  const w = 396,
    hem = Math.round(w + length * flare * 0.82)
  return [0, 1].map((i) => {
    const x = (hem + 90) * i + hem / 2
    return [
      [x - w / 2, length],
      [x + w / 2, length],
      [x + hem / 2, 0],
      [x - hem / 2, 0],
    ]
  })
}
export function dxf(length, flare) {
  const records = [
    0,
    'SECTION',
    2,
    'HEADER',
    9,
    '$INSUNITS',
    70,
    4,
    0,
    'ENDSEC',
    0,
    'SECTION',
    2,
    'ENTITIES',
  ]
  for (const panel of panels(length, flare)) {
    records.push(0, 'LWPOLYLINE', 8, 1, 90, 4, 70, 1)
    for (const [x, y] of panel) records.push(10, x, 20, y)
  }
  return records.concat(0, 'ENDSEC', 0, 'EOF', '').join('\n')
}
