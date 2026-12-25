import { MathUtils, Matrix4, Euler } from 'three'
const { abs, exp, sign } = Math
const { lerp, smoothstep: smooth, degToRad } = MathUtils
const bell = (x) => exp(-x * x)

// All distances in head-local metres. The neck blends out before the collar.
// Use the same deformed surface for editing, Gaussian detail and GLB export.
export function portraitRig(geo, rest, hair) {
  const p = geo.attributes.position
  const weights = new Float32Array(p.count * 11)
  for (let n = 0; n < p.count; n++) {
    const x = abs(rest[n * 3]),
      y = rest[n * 3 + 1],
      z = rest[n * 3 + 2],
      i = n * 11
    const front = smooth(z, 0.019, 0.06)
    const area = (cx, cy, w, h) => bell((x - cx) / w) * bell((y - cy) / h) * front
    weights[i] = area(0.026, -0.063, 0.016, 0.019)
    weights[i + 1] = area(0, -0.081, 0.05, 0.034) * smooth(-y, 0.052, 0.077)
    weights[i + 2] = area(0.031, 0.018, 0.026, 0.01)
    weights[i + 3] = area(0.031, 0, 0.021, 0.012)
    weights[i + 4] = area(0.04, -0.027, 0.023, 0.023)
    weights[i + 5] = area(0, -0.063, 0.03, 0.018)
    weights[i + 6] = area(0.012, -0.028, 0.016, 0.018)
    weights[i + 7] = smooth(-y, 0.022, 0.088) * (1 - smooth(-y, 0.098, 0.129))
    weights[i + 8] = smooth(y, -0.182, -0.083)
    weights[i + 9] = area(0, -0.063, 0.017, 0.008)
    weights[i + 10] = smooth(rest[n * 3], -0.016, 0.016)
  }
  const rotation = new Matrix4(),
    euler = new Euler(0, 0, 0, 'YXZ')
  return (s) => {
    const m = rotation.makeRotationFromEuler(
      euler.set(-degToRad(s.pitch), degToRad(s.yaw), -degToRad(s.roll)),
    ).elements
    hair.rotation.copy(euler)
    hair.position.set(0, 0.067, 0).applyEuler(euler)
    hair.position.y -= 0.067
    const jaw = s.mouth * 0.01,
      purse = s.pucker * 0.01
    for (let n = 0; n < p.count; n++) {
      const x = rest[3 * n],
        y = rest[3 * n + 1],
        z = rest[3 * n + 2],
        i = n * 11,
        side = weights[i + 10]
      const smile = lerp(s.smileRight, s.smile, side) * 0.01
      const brow = lerp(s.browRight, s.brow, side) * 0.01
      const squint = lerp(s.squintRight, s.squint, side) * 0.01
      const blink = lerp(s.blink, s.wink, side) * 0.01
      const wrinkle = lerp(s.wrinkleRight, s.wrinkle, side) * 0.01
      const cheek = weights[i + 4] * (Math.max(0, smile) * 0.72 + squint * 0.35)
      const lips = weights[i + 5] * purse
      const corner = weights[i] * smile
      const dx =
        x *
          (1 +
            (s.jaw / 100 - 1) * weights[i + 7] -
            0.57 * lips -
            0.18 * jaw * weights[i + 5] * (1 - smile)) +
        sign(x) * (0.0068 * corner + 0.002 * cheek + 0.003 * Math.min(0, brow) * weights[i + 2])
      const dy =
        y +
        0.0068 * corner -
        0.011 * jaw * weights[i + 1] +
        0.007 * brow * weights[i + 2] +
        0.005 * cheek -
        weights[i + 3] *
          (y * (0.45 * squint + 0.49 * blink - 0.32 * blink * squint) + 0.0018 * blink) +
        0.003 * wrinkle * weights[i + 6]
      const dz =
        z +
        0.011 * lips +
        0.005 * cheek -
        0.003 * corner -
        0.004 * jaw * weights[i + 9] +
        0.003 * wrinkle * weights[i + 6] +
        0.002 * blink * weights[i + 3]
      const a = weights[i + 8],
        pivot = dy + 0.067
      p.setXYZ(
        n,
        lerp(dx, m[0] * dx + m[4] * pivot + m[8] * dz, a),
        lerp(dy, m[1] * dx + m[5] * pivot + m[9] * dz - 0.067, a),
        lerp(dz, m[2] * dx + m[6] * pivot + m[10] * dz, a),
      )
    }
    p.needsUpdate = true
    geo.computeVertexNormals()
    geo.boundingSphere = null
    geo.boundingBox = null
  }
}
