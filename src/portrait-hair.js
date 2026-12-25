import * as T from 'three'

// Tapered ribbons break up the silhouette of the projected hair. Their roots
// lie on the calibrated surface and follow the skull above the neck blend.
export function portraitHair(index, surface) {
  const pos = [],
    rgb = [],
    indices = []
  let seed = index + 47
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const tint = new T.Color([0x281c1a, 0x291f1c, 0x9c562e, 0x99928b][index])
  function strand(curve, radius, steps) {
    const color = tint.clone().multiplyScalar(0.38 + random() * 1.52)
    const offset = pos.length / 3
    const angle = random() * Math.PI
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        p = curve(t)
      const width = radius * (1 - t * t * 0.94)
      for (const side of [-1, 1]) {
        pos.push(
          p.x + width * side * Math.cos(angle),
          p.y + width * side * Math.sin(angle),
          p.z + width * side * 0.45,
        )
        rgb.push(color.r, color.g, color.b)
      }
      const k = offset + j * 2
      if (j) indices.push(k - 2, k, k - 1, k, k + 1, k - 1)
    }
  }
  for (let n = 0; n < 540; n++) {
    const a0 = (random() - 0.5) * Math.PI * 2
    const y0 = 0.118 - random() * 0.062
    const drop = 0.012 + 0.027 * random()
    if (Math.abs(a0) < 0.88 && y0 - drop < 0.082) continue
    const sweep = (random() * 0.46 + 0.15) * Math.sign(a0)
    const lift = 0.001 + random() ** 3 * 0.005
    strand(
      (t) => {
        const y = y0 - drop * t,
          a = a0 + sweep * t
        const p = surface(y, a)
        const d = Math.sin(t * Math.PI) * lift - 0.0006
        return p.addScaledVector(p.clone().normalize(), d)
      },
      0.00009 + random() * 0.00013,
      10,
    )
  }
  if (index === 2) {
    for (const side of [-1, 1])
      for (let n = 0; n < 94; n++) {
        const free = n > 66
        const root = surface(0.027 + random() * 0.012, side * (1.11 + random() * 0.14))
        const length = (free ? 0.14 : 0.096) + 0.019 * random()
        const phase = random() * 0.8 + side * 0.34
        const drift = random() * 0.008
        strand(
          (t) => {
            const wave = Math.sin(9.6 * t + phase)
            const x = (free ? 0.078 : 0.062) + 0.009 * wave + drift
            return new T.Vector3(
              T.MathUtils.lerp(root.x, side * x, T.MathUtils.smoothstep(t, 0, 0.45)),
              root.y - length * t,
              root.z + 0.009 * Math.sin(10 * t) + 0.014 * t,
            )
          },
          0.0001 + random() * 0.00015,
          26,
        )
      }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.setIndex(indices)
  const hair = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    }),
  )
  hair.name = 'Loose hair'
  return hair
}
