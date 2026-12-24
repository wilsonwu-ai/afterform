import * as T from 'three'

// Unit directions for each successive limb segment, mirrored about the sagittal plane.
const low = [0.21, -1, 0, -0.03, -1, 0.23],
  hip = [0.79, -0.84, -0.1, -0.83, -0.46, 0.33]
const reach = [0.12, 0.05, 1, 0, 0.13, 1],
  out = [1, 0, 0.04, 1, 0.03, 0.11],
  up = [0.23, 1, 0.08, -0.1, 1, 0.02]
const guard = [0.35, -1, 0.5, -0.44, 1, 0.42],
  wave = [0.95, -0.05, 0, 0.1, 1, 0.27]
const back = [0.08, -1, -0.55, -0.35, -0.8, -0.31],
  curl = [0.18, -1, 0, 0.02, 0.25, 1]
const arms = [
  ['Relax', low],
  ['Hands on hips', hip],
  ['Wave', wave, low],
  ['Stretch', up],
  ['Point', out, hip],
  ['Reach forward', reach],
  ['Boxing guard', guard],
  ['Punch', reach, guard],
  ['Sprint', curl, back],
  ['Balance', out],
  ['Victory', [0.85, 1, 0, 0.8, 1, 0]],
  ['Carry', curl],
  ['Ask', wave],
  ['Salute', [1, 0.1, 0.1, -0.74, 0.49, 0.28], low],
  ['Leap', up, out],
  ['Offer', curl, low],
  ['Swing', back, reach],
  ['Dive', [0.14, 0.8, 0.7, -0.35, 0.9, 0.85]],
  ['Throw', wave, reach],
  ['Surrender', [1, 0.24, 0, -0.08, 1, 0.15]],
  ['Look up', up, hip],
  ['Reach across', [0, -0.27, 1, -1, 0.2, 0.22], low],
  ['Elbows out', [1, -0.6, 0, -0.83, 0.04, 0.68]],
  ['Low wings', [1, -1, 0, 1, -1, 0.18]],
]
const stand = [0.053, -1, 0, 0.04, -1, -0.03],
  step = [0.05, -1, 0.71, 0, -1, 0.09],
  trail = [0.08, -1, -0.24, 0, -1, -0.65]
const sit = [0.12, 0, 1, 0.05, -1, -0.06],
  kneel = [0.1, -1, 0, 0.1, -0.05, -1]
const stances = [
  ['Standing', 'Neutral', stand],
  ['Standing', 'Wide', [0.36, -1, 0.04, 0.4, -1, -0.04]],
  ['Standing', 'Shift', stand, [0.43, -1, 0.27, 0.16, -1, -0.23]],
  ['Standing', 'Together', [-0.17, -1, 0, 0.01, -1, 0]],
  ['Motion', 'Walk', step, trail],
  ['Motion', 'Stride', trail, step],
  ['Motion', 'Run', [0.1, -0.5, 1, 0, -1, -0.4], [0.09, -1, -0.3, 0, 0.04, -1]],
  ['Motion', 'High knee', [0.18, 0.03, 1, 0.2, -1, -0.2], stand],
  ['Motion', 'Kick', [0.13, -0.2, 1, 0.03, -0.13, 1], stand],
  ['Motion', 'Side kick', [1, -0.22, 0.4, 1, -0.22, 0.24], stand],
  ['Motion', 'Lunge', [0.22, -0.38, 1, 0, -1, -0.03], [0.15, -0.55, -0.77, 0, -0.46, -0.8]],
  ['Motion', 'Squat', [0.61, -0.36, 0.8, 0.07, -1, -0.37]],
  ['Motion', 'Ballet', stand, [0.8, -0.2, 0, -0.66, -1, -0.23]],
  ['Seated', 'Chair', sit],
  ['Seated', 'Bench', sit, [0.23, -0.19, 1, 0.1, -0.63, 0.9]],
  ['Seated', 'Floor', [0.13, 0.12, 1, 0.1, -0.19, 1]],
  ['Seated', 'Rest', [0.26, 0.79, 1, 0.04, -1, 0.58], [0.09, 0.12, 1, 0.2, -0.18, 1]],
  ['Kneeling', 'Kneel', kneel],
  ['Kneeling', 'Half kneel', sit, kneel],
  ['Reclining', 'On back', [0.165, -1, 0.055, 0.16, -1, -0.04]],
  ['Reclining', 'Bent knees', [0.1, -1, 0.98, 0, -1, -1]],
  ['Reclining', 'Leg lift', stand, [0.08, -0.06, 1, 0, -0.1, 1]],
]
export const poses = stances.flatMap(([category, stance, leg, other = leg], j) =>
  arms.map(([gesture, arm, left = arm], i) => ({
    id: j * arms.length + i,
    category,
    stance,
    gesture,
    legs: [leg, other],
    arms: [arm, left],
  })),
)
export const rig = (p) => {
  const parts = {}
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? 1 : -1
    for (const [type, y, x, l1, l2] of [
      ['arms', 0.47, 0.2, 0.296, 0.257],
      ['legs', -0.07, 0.094, 0.428, 0.423],
    ]) {
      const [a, b, c, d, e, f] = p[type][i]
      const start = new T.Vector3(s * x, y, 0)
      const mid = start.clone().add(new T.Vector3(s * a, b, c).setLength(l1))
      const end = mid.clone().add(new T.Vector3(s * d, e, f).setLength(l2))
      ;(parts[type] ??= []).push([start, mid, end])
    }
  }
  return parts
}

export function lights(scene) {
  const key = new T.DirectionalLight(0xfff9f2, 2.05)
  key.position.set(-3, 6, 4)
  const rim = new T.DirectionalLight(0xfff7ef, 1.37)
  rim.position.set(2, 1, -3)
  const fill = new T.HemisphereLight(0xf5faff, 0xa99c94, 1.72)
  scene.add(fill, key, rim)
  return { key, rim, fill }
}
export function shape(parent, geo, mat, pos, scale) {
  const item = new T.Mesh(geo, mat)
  if (pos) item.position.copy(pos)
  if (scale) item.scale.set(...scale)
  parent.add(item)
  return item
}
const Y = new T.Vector3(0, 1, 0)
export function ellipse(parent, mat, pos, ...scale) {
  return shape(parent, new T.SphereGeometry(1, 18, 14), mat, pos, scale)
}
export function limb(parent, mat, a, b, profile, depth = 1) {
  const axis = b.clone().sub(a),
    length = axis.length()
  const pts = profile.map(([y, r]) => new T.Vector2(r, y * length))
  const obj = shape(parent, new T.LatheGeometry(pts, 24), mat, a, [1, 1, depth])
  obj.quaternion.setFromUnitVectors(Y, axis.normalize())
  return obj
}
export function outline(object, amount = 0.0036) {
  const shells = []
  object.traverse((o) => {
    if (o.isMesh) shells.push(o)
  })
  const ink = new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader:
      'void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.xyz+=normalize(normalMatrix*normal)*' +
      amount +
      ';gl_Position=projectionMatrix*p;}',
    fragmentShader: 'void main(){gl_FragColor=vec4(.18,.18,.2,1.);}',
  })
  const fill = new T.MeshBasicMaterial({ color: 0xfffdf8, side: T.DoubleSide })
  for (const o of shells) {
    o.material = fill
    const shell = new T.Mesh(o.geometry, ink)

    o.add(shell)
  }
}
export function release(group) {
  const materials = new Set()
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose()
    if (o.material) materials.add(o.material)
  })
  materials.forEach((m) => m.dispose())
  group.removeFromParent()
}
const v = (...a) => new T.Vector3(...a)
export function mannequin(p, line) {
  const body = new T.Group(),
    joints = rig(p)
  const mat = new T.MeshStandardMaterial({ color: 0xd7d5cf, roughness: 0.78 })
  const joint = new T.MeshStandardMaterial({ color: 0xaaa9a6, roughness: 0.77 })
  const section = (a, b, r, profile, z) =>
    limb(
      body,
      mat,
      a,
      b,
      profile.map((s, i) => [i / (profile.length - 1), s * r]),
      z,
    )
  section(
    v(0, -0.151, 0),
    v(0, 0.555, 0),
    0.2,
    [0.34, 0.78, 0.88, 0.76, 0.66, 0.71, 0.84, 0.97, 1, 0.92, 0.37],
    0.69,
  )
  section(v(0, 0.524, 0), v(0, 0.64, 0), 0.063, [1.3, 0.93, 1], 1)
  section(
    v(0, 0.59, 0.016),
    v(0, 0.829, 0.016),
    0.1,
    [0.19, 0.68, 0.83, 0.93, 1, 0.99, 0.89, 0.68, 0],
    1.08,
  )
  for (const sign of [1, -1]) ellipse(body, mat, v(sign * 0.094, 0.69, 0.006), 0.014, 0.029, 0.018)
  joints.arms.forEach(([a, b, c], i) => {
    ellipse(body, joint, a, 0.068, 0.068, 0.067)
    section(a, b, 0.064, [0.86, 1, 0.94, 0.89, 0.68, 0.54], 0.96)
    ellipse(body, joint, b, 0.042, 0.042, 0.042)
    section(b, c, 0.049, [0.71, 1, 0.97, 0.78, 0.66, 0.52], 0.95)
    const d = c.clone().sub(b).normalize()
    const palm = ellipse(body, mat, c.clone().addScaledVector(d, 0.057), 0.035, 0.079, 0.023)
    palm.quaternion.setFromUnitVectors(Y, d)
    ellipse(
      body,
      mat,
      c
        .clone()
        .addScaledVector(d, 0.05)
        .add(v(i ? 0.026 : -0.026, 0, 0.014)),
      0.016,
      0.036,
      0.014,
    ).quaternion.copy(palm.quaternion)
  })
  joints.legs.forEach(([a, b, c]) => {
    section(a, b, 0.09, [0.81, 1, 0.98, 0.89, 0.75, 0.63, 0.55], 1.13)
    ellipse(body, joint, b, 0.054, 0.054, 0.055)
    section(b, c, 0.063, [0.72, 0.95, 1, 0.94, 0.72, 0.55, 0.49, 0.51], 1.11)
    ellipse(body, mat, c.clone().add(v(0, -0.036, 0.062)), 0.051, 0.049, 0.115)
    ellipse(body, mat, c.clone().add(v(0, -0.012, 0.013)), 0.044, 0.05, 0.06)
  })
  if (p.category === 'Reclining') body.rotation.x = -Math.PI / 2
  if (line) outline(body)
  return body
}
