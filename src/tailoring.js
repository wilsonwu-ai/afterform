import { drapeCap } from './drape-cap.js'
import { splitCap } from './spec.js'
import { fabrics as prepareFabric } from './weave.js'
import { captureHead } from './capture.js'
import { inspectGrid, colors } from './inspect.js'
import { expressionRig } from './expression.js'
import * as T from 'three'
import Delaunator from 'delaunator'
import { handFactory } from './hands.js'
import { rig, poses } from './figure.js'
import { skirt, textiles, fitNotes } from './look.js'

const { sin, cos, PI, max, min, abs } = Math
const tau = 2 * PI
const v = (...args) => new T.Vector3(...args)
const Y = v(0, 1, 0)
const mix = T.MathUtils.lerp
const clamp = T.MathUtils.clamp
const material = (color, others = {}) =>
  new T.MeshStandardMaterial({ color, roughness: 0.74, side: T.DoubleSide, ...others })
function mesh(root, geo, mat, position) {
  const m = new T.Mesh(geo, mat)
  if (position) m.position.copy(position)
  root.add(m)
  m.castShadow = m.receiveShadow = true
  return m
}
function oval(root, mat, x, y, z, w, h, d) {
  const m = mesh(root, new T.SphereGeometry(1, 28, 20), mat, v(x, y, z))
  m.scale.set(w, h, d)
  return m
}
function pipe(root, mat, points, radius) {
  return mesh(
    root,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points),
      max(10, points.length * 2),
      radius,
      7,
      false,
    ),
    mat,
  )
}
function ring(root, mat, fn, radius) {
  return pipe(
    root,
    mat,
    Array.from({ length: 101 }, (_, i) => fn((i * tau) / 100)),
    radius,
  )
}
// Grid with a UV seam at the back. Keep normal continuity across both edges.
function surface(root, mat, cols, rows, fn) {
  const geo = new T.BufferGeometry()
  const xyz = [],
    uv = [],
    indices = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        t = j / rows
      xyz.push(...fn((u - 0.5) * tau, t, j))
      uv.push(u, 1 - t)
      const a = j * (cols + 1) + i,
        b = a + cols + 1
      if (i < cols && j < rows) indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const normal = geo.attributes.normal
  for (let j = 0; j <= rows; j++) {
    const a = j * (cols + 1),
      b = a + cols
    const n = v().fromBufferAttribute(normal, a).add(v().fromBufferAttribute(normal, b)).normalize()
    normal.setXYZ(a, ...n)
    normal.setXYZ(b, ...n)
  }
  return mesh(root, geo, mat)
}
function profile(keys, t) {
  const end = keys.findIndex(([k]) => k >= t)
  if (end <= 0) return keys[end === 0 ? 0 : keys.length - 1][1]
  const [x, y] = keys[end - 1],
    [nx, ny] = keys[end]
  return mix(y, ny, (t - x) / (nx - x))
}
function loadImg(src) {
  const image = new Image()
  image.src = src
  return image.decode().then(() => image)
}
export async function fittingAssets() {
  const [atlas, faces, hand] = await Promise.all([
    loadImg(import.meta.env.BASE_URL + 'atlas.webp'),
    fetch(import.meta.env.BASE_URL + 'faces.json').then((r) => r.json()),
    handFactory(),
  ])
  return { atlas, faces, hand }
}
function texture(image) {
  const map = new T.Texture(image)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}
function makeHead(root, s, assets, image, skin) {
  const head = new T.Group()
  head.name = 'Portrait'
  head.position.set(0, 0.535, 0.016)
  root.add(head)
  const { points } = s.scan || assets.faces[s.face]
  const [left, right] = [points[234], points[454]]
  const cx = (left[0] + right[0]) / 2,
    cy = (left[1] + right[1]) / 2
  const span = right[0] - left[0]
  const geom = new T.BufferGeometry()
  const xyz = [],
    uv = []
  const w = [0.145, 0.157, 0.147, 0.158][s.face]
  for (const [x, y, z] of points) {
    const u = (x - cx) / span
    const y0 = ((cy - y + u * (right[1] - left[1])) * w) / span
    xyz.push(
      u * w * (1 + (s.jaw / 100 - 1) * T.MathUtils.smoothstep(-y0, 0.018, 0.093)),
      y0,
      0.005 + ((0.5 * (left[2] + right[2]) + u * (right[2] - left[2]) - z) * w) / span,
    )
    uv.push(...(image ? [x, 1 - y] : [(s.face + x) / 4, 1 - (1 + y) / 3]))
  }
  geom.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geom.setIndex(new T.BufferAttribute(Delaunator.from(points).triangles, 1))
  geom.computeVertexNormals()
  head.express = expressionRig(geom)
  head.express(s)
  const faceTexture = texture(image || assets.atlas)
  const mask = mesh(
    head,
    geom,
    material('#ece7e5', {
      map: faceTexture,
      emissiveMap: faceTexture,
      emissive: 0x777777,
      roughness: 0.86,
    }),
  )
  mask.name = 'Face'
  // Taper the head toward the chin. The oval edge extends to the nape.
  const rim = [
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152,
    148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
  ]
  surface(head, skin, rim.length, 16, (a, t) => {
    const k = rim[Math.round((a / tau + 0.5) * rim.length) % rim.length] * 3
    const fall = cos((t * PI) / 2)
    return v(
      xyz[k] * fall,
      mix(-0.005, xyz[k + 1], fall),
      mix(xyz[k + 2] - 0.001, -0.09, sin((t * PI) / 2)),
    )
  })
  const hair = material(s.hairColor, { roughness: 0.58 })
  const accent = material(new T.Color(s.hairColor).multiplyScalar(1.52), { roughness: 0.63 })
  const metal = material('#e2b572', { metalness: 0.55, roughness: 0.28 })
  for (const sign of [-1, 1]) {
    oval(head, skin, sign * w * 0.498, -0.012, -0.001, 0.012, 0.027, 0.013)
    if (s.face % 2 === 0) oval(head, metal, sign * w * 0.522, -0.04, 0.006, 0.005, 0.009, 0.005)
  }
  const bob = s.hair === 0,
    wave = s.hair === 2
  const hairLine = (a, t) => {
    const front = Math.max(0, cos(a))
    const open = T.MathUtils.smoothstep(front, 0.45, 0.79)
    const end = bob
      ? mix(2.9, 1.21 + 0.045 * sin(a * 9) + 0.03 * sin(a * 19), open)
      : wave
        ? mix(3.53, 1.035 + abs(a + 0.13) * 0.32 + 0.024 * sin(16 * a), open)
        : mix(2.08, 1.01 + 0.054 * cos(7 * a), open)
    const alpha = t * end
    const fringe = max(0, alpha - 1.7)
    const rad =
      sin(min(alpha, 1.73)) *
        (1 + 0.007 * cos(a * 49 + sin(alpha * 4)) + 0.013 * sin(a * 17 + alpha * 2)) +
      (wave
        ? 0.22 * fringe + 0.08 * sin(alpha * 10 + a * 4) * fringe
        : bob
          ? 0.09 * fringe
          : -0.27 * fringe)
    const y = 0.13 * cos(min(alpha, 1.7)) - 0.109 * fringe + 0.001 * sin(a * 9)
    return v(
      (w * 0.5 + (wave || bob ? 0.017 : 0.007)) * rad * sin(a),
      y,
      -0.01 + 0.097 * rad * cos(a) - fringe * (wave ? 0.033 : 0.006),
    )
  }
  // Fine, repeatable root-to-tip variation in the same UV space as the swept locks.
  const fibers = new Uint8Array(1024 * 128 * 4)
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 1024; i++) {
      const a = i + 3 * sin(j * 0.056 + i * 0.037) + 1.8 * cos(j * 0.12 + i * 0.024)
      const n = clamp(
        (215 + 19 * sin(a * 0.39) + 16 * cos(a * 1.73) + 24 * sin(a * 2.87) + 11 * cos(a * 5.53)) *
          (1.1 - j * 0.0017),
        90,
        255,
      )
      fibers.set([n, n, n, 255], (i + j * 1024) * 4)
    }
  hair.map = new T.DataTexture(fibers, 1024, 128)
  hair.map.magFilter = T.LinearFilter
  hair.map.minFilter = T.LinearMipMapLinearFilter
  hair.map.generateMipmaps = true
  hair.map.needsUpdate = true
  surface(head, hair, 160, 50, hairLine)
  for (let i = 0; i < 68; i++) {
    const a = (i * tau) / 68 - PI
    if (s.hair === 1) {
      for (let j = 1; j < 8; j++) {
        const p = hairLine(a + 0.02 * sin(j * 15), j / 8)
        oval(head, hair, ...p, 0.012, 0.013 + 0.004 * sin(i * 2 + j), 0.012)
      }
    } else {
      const points = Array.from({ length: 23 }, (_, n) =>
        hairLine(
          a + 0.083 * sin(a * 2) * sin(n / 7) + 0.02 * cos(a * 8 + n * 0.32),
          ((n + 1) * (1 + 0.038 * sin(i * 19))) / 23,
        ),
      )
      pipe(head, i % 4 === 1 ? accent : hair, points, i % 4 === 1 ? 0.00036 : 0.00064)
    }
  }
  // A fitted neck supports the jaw, including through profile and rear views.
  const neckMesh = surface(root, skin.clone(), 48, 12, (a, t) =>
    v(sin(a) * (0.043 + 0.015 * t ** 3), 0.5 - 0.16 * t, cos(a) * (0.052 + 0.012 * t ** 3) - 0.006),
  )
  const shade = []
  for (let j = 0; j <= 12; j++)
    for (let i = 0; i <= 48; i++) {
      const factor = 0.35 + 0.52 * T.MathUtils.smoothstep(j, 1, 10)
      shade.push(factor, factor * 0.94, factor * 0.91)
    }
  neckMesh.material.vertexColors = true
  neckMesh.geometry.setAttribute('color', new T.Float32BufferAttribute(shade, 3))
  return head
}

const X = v(1, 0, 0)
function sleeve(
  root,
  chain,
  mat,
  skin,
  fit,
  cuff,
  puff,
  isLeg,
  hand,
  side,
  folds,
  draft,
  inspect,
  study,
) {
  const [a, b, c] = chain
  const path = new T.CatmullRomCurve3([a, a.clone().lerp(b, 0.66), b, b.clone().lerp(c, 0.28), c])
  const n = 48,
    centers = path.getSpacedPoints(n)
  const frames = path.computeFrenetFrames(n, false)
  const frame = (j, angle, r, d = 1) =>
    centers[j]
      .clone()
      .addScaledVector(frames.normals[j], r * sin(angle))
      .addScaledVector(frames.binormals[j], r * d * cos(angle))
  if (cuff < 1 || study) {
    surface(root, skin, 30, n, (u, t, j) =>
      frame(
        j,
        u,
        profile(
          isLeg
            ? [
                [0, 0.085],
                [0.32, 0.065],
                [0.51, 0.049],
                [0.67, 0.059],
                [0.94, 0.034],
                [1, 0.037],
              ]
            : [
                [0, 0.049],
                [0.33, 0.046],
                [0.52, 0.037],
                [0.65, 0.042],
                [1, 0.026],
              ],
          t,
        ) * fit,
      ),
    )
  }
  const end = Math.round(cuff * n)
  if (study) {
    // Both arms keep a continuous deltoid, including the uncovered side.
    const axis = b.clone().sub(a).normalize()
    const shoulder = surface(root, skin, 30, 18, (angle, t) => {
      const p = frame(0, angle, 0.049 * fit * cos((PI * t) / 2))
      return p.addScaledVector(axis, -0.051 * fit * sin((PI * t) / 2))
    })
    shoulder.name = 'Shoulder'
    if (!draft.placement || (draft.placement === 1 ? side === 1 : side === -1))
      study.pins.push(
        drapeCap({
          root,
          d: draft,
          chain,
          path,
          side,
          fit,
          mat,
          thread: study.thread,
          inspect,
          surface,
          pipe,
          folds,
        }),
      )
  } else if (end > 0) {
    const base = isLeg ? 0.103 : 0.068
    const cut = (u, t, j) => {
      const elbow = Math.exp(-((t * cuff - 0.55) ** 2) * 80)
      let r = isLeg ? mix(base, 0.081, t) : mix(base, 0.048, t)
      if (isLeg) r += 0.002 * sin(7 * u + 3 * t)
      if (draft) {
        const edge = draft.cuff / (200 * PI * fit)
        r = mix(base, edge, t)
        if (draft.shape === 1)
          r += 0.036 * Math.exp(-((t - 0.21) ** 2) * 26) * (1 + 0.14 * sin(12 * u + 4 * t))
        if (draft.shape === 2)
          r += 0.049 * sin(t ** 2 * PI) ** 0.59 * (1 + 0.18 * sin(14 * u + 2 * t))
        if (draft.shape === 3) r += 0.027 * t ** 3
      }
      if (puff) r += 0.023 * (0.4 + abs(sin(t * PI * 6)) ** 0.45)
      r += (0.001 + elbow * 0.005 + 0.005 * t ** 6) * folds * sin(t * 62 + 2.7 * cos(u * 2 + 4 * t))
      if (!isLeg && !draft) r *= 1 - 0.19 * T.MathUtils.smoothstep(t, 0.91, 0.95)
      if (isLeg) r *= mix(0.74, 1, T.MathUtils.smoothstep(t, 0.04, 0.22))
      if (!isLeg) r *= 0.87 + 0.13 * T.MathUtils.smoothstep(t, 0, 0.092)
      return frame(j, u, r * fit, isLeg ? 1.04 : 1)
    }
    const arm = surface(root, mat, 42, end, cut)
    if (inspect) inspect(arm, 42, 'sleeve')
    if (draft?.shape === 2) {
      const cuffBand = surface(root, mat, 42, 4, (u, t, j) =>
        frame(Math.max(0, end - 4 + j), u, draft.cuff / (200 * PI) + 0.006),
      )
      if (inspect) inspect(cuffBand, 42, 'cuff')
    }
    ring(root, mat, (u) => cut(u, 1, end), 0.003)
    if (!isLeg) {
      const capMat = arm.material.vertexColors
        ? material(new T.Color().fromBufferAttribute(arm.geometry.attributes.color, 0))
        : mat
      const cap = surface(root, capMat, 42, 12, (u, t) => {
        const edge = cut(u, 0, 0)
        const crown = a.clone().add(v(-side * 0.032, 0.039, 0))
        return edge.lerp(crown, 1 - cos((t * PI) / 2)).addScaledVector(Y, 0.015 * sin(t * PI))
      })
      // Carry the sleeve's fabric and normals over the shoulder seam.
      const capUV = cap.geometry.attributes.uv
      for (let j = 0; j < capUV.count; j++) capUV.setY(j, 1 - (1 - capUV.getY(j)) * 0.12)
      const armNormals = arm.geometry.attributes.normal
      const capNormals = cap.geometry.attributes.normal
      for (let j = 0; j < 43; j++) {
        const n = v()
          .fromBufferAttribute(armNormals, j)
          .sub(v().fromBufferAttribute(capNormals, j))
          .normalize()
        armNormals.setXYZ(j, ...n)
        capNormals.setXYZ(j, ...n.negate())
      }
    }
  }
  const dir = c.clone().sub(b).normalize()
  if (hand) {
    const palm = mesh(root, hand, skin, c)
    palm.scale.x = side
    palm.quaternion.setFromUnitVectors(Y.clone().negate(), dir)
    palm.rotateY(side * 1.13)
    oval(root, skin, ...c, 0.025, 0.035, 0.026)
  } else {
    const shoe = material('#352720', { roughness: 0.49 })
    const sole = material('#1f1916', { roughness: 0.82 })
    const seam = material('#48352a')
    const boot = new T.Group()
    boot.position.copy(c)
    root.add(boot)
    boot.rotation.y = side * 0.085
    boot.rotation.x = clamp(-dir.z * 0.5, -1.1, 1.1)
    const round = (x) => Math.sign(x) * abs(x) ** 0.79
    // Continuous leather last from the top edge to the welt. Widen
    // the ball of the foot and lift the arch above a short block heel.
    const outline = (a, t) => {
      const q = round(cos(a)),
        u = round(sin(a))
      const toe = profile(
        [
          [0, 0.052],
          [0.4, 0.048],
          [0.52, 0.063],
          [0.66, 0.096],
          [0.77, 0.153],
          [0.87, 0.18],
          [1, 0.181],
        ],
        t,
      )
      const heel = profile(
        [
          [0, -0.055],
          [0.45, -0.054],
          [0.85, -0.069],
          [1, -0.068],
        ],
        t,
      )
      const z = mix(heel, toe, 0.5 + 0.5 * q)
      const w = profile(
        [
          [0, 0.048],
          [0.46, 0.04],
          [0.7, 0.043],
          [1, 0.047],
        ],
        t,
      )
      const raised =
        0.022 * (1 - T.MathUtils.smoothstep(z, 0.005, 0.12)) +
        0.005 * T.MathUtils.smoothstep(z, 0.14, 0.18)
      const y = mix(0.092, -0.071, t) + raised * t ** 2
      return v(u * w * (1 + 0.09 * sin(4 * q) * t * t), y, z)
    }
    surface(boot, shoe, 60, 36, outline)
    surface(boot, sole, 60, 6, (a, t) => {
      const p = outline(a, 1)
      p.x *= 1.04
      p.z = p.z * 1.021 - 0.001
      p.y -= 0.012 * t
      return p
    })
    surface(boot, sole, 60, 3, (a, t) => {
      const p = outline(a, 1)
      p.x *= 1.04 * (1 - t)
      p.y -= 0.012
      p.z = mix(p.z * 1.021 - 0.001, 0.05, t)
      return p
    })
    const block = (a, t) =>
      v(
        0.038 * round(sin(a)) * (1 - 0.07 * t),
        -0.056 - 0.027 * t,
        -0.023 + 0.042 * round(cos(a)) * (1 - 0.06 * t),
      )
    surface(boot, sole, 40, 3, block)
    surface(boot, sole, 40, 1, (a, t) => block(a, 1).lerp(v(0, -0.083, -0.023), t))
    for (const t of [0, 0.048, 0.97]) ring(boot, seam, (a) => outline(a, t), 0.0014)
    pipe(
      boot,
      seam,
      Array.from({ length: 24 }, (_, i) => outline(side * 1.64, i / 23)),
      0.0012,
    )
    surface(boot, sole, 56, 4, (a, t) => outline(a, 0).lerp(v(0, 0.081, 0), t))
  }
}

// Build all garment sections in metres in a waist-relative coordinate frame.
// Fitted surfaces replace covered body parts so there is no unclothed render.
export async function dress(s, assets, strain = false, pieces = false) {
  const [portrait, print, textile] = await Promise.all([
    s.portrait && loadImg(s.portrait),
    s.print && loadImg(s.print),
    prepareFabric(!strain && !pieces),
  ])
  const root = new T.Group()
  const d = s.draft
  const split = d?.shape === splitCap
  const capStudy = split
    ? { thread: material(new T.Color(s.color).multiplyScalar(0.35)), pins: [] }
    : null
  if (split) capStudy.thread.name = 'Construction seam'
  const g = s.garment,
    pleat = skirt(g),
    coat = g === 3,
    suit = g === 1,
    puff = g === 5
  const [, , softness, roughness] = textiles[s.fabric]
  const flow = softness * (1.28 - 0.008 * s.stiffness)
  const skin = material(s.skin, { roughness: 0.86 })
  skin.name = 'Skin'
  const cloth = material(print ? '#ffffff' : s.color, { roughness: Math.max(0.54, roughness) })
  if (print) {
    cloth.map = texture(print)
    cloth.map.wrapS = cloth.map.wrapT = T.RepeatWrapping
    cloth.map.repeat.set(s.tile, s.tile)
  }
  const trim = material(new T.Color(s.color).multiplyScalar(0.66))
  const gold = material('#c89854', { metalness: 0.4, roughness: 0.34 })
  const leather = material('#58372a')
  const ivory = material('#eee6d6')
  const shirt = g === 4 ? ivory : cloth
  const trousers = suit ? cloth : material(g === 0 ? '#dbd2bc' : '#323338')
  const sleeves = textile(shirt, 'sleeve')
  const pants = pleat ? trousers : textile(trousers, 'leg')
  const head =
    (s.realism && (await captureHead(root, s, portrait))) ||
    makeHead(root, s, assets, portrait, skin)
  const k = s.height / 176
  const pose = poses[s.pose],
    body = rig(pose)
  const chest = (d?.chest ? max(s.chest, d.chest) : s.chest + 2 + s.ease) / 545,
    waist = max(s.waist, fitNotes(s).waist) / 550,
    hips = (d?.hips ? max(s.hips, d.hips) : s.hips + s.ease) / 550
  const inspected = new Map()
  const inspect =
    strain || pieces
      ? (m, cols, part, reference) => {
          const shortage = (y) => {
            if (!d || part === 'sleeve' || part.startsWith('cap') || part === 'cuff') return 0
            const zone = (body, target, center, width) =>
              target ? Math.max(0, body / target - 1) * Math.exp(-(((y - center) / width) ** 2)) : 0
            return max(
              zone(s.waist, d.waist, 0, 0.077),
              zone(s.chest, d.chest, 0.21, 0.094),
              zone(s.hips, d.hips, -0.18, 0.086),
            )
          }
          const refresh = inspectGrid(
            m,
            cols,
            reference || m.geometry.attributes.position.array.slice(),
            shortage,
            pieces,
            part,
          )
          if (refresh) inspected.set(m, refresh)
        }
      : null
  const shoulder = clamp((((s.chest / 545) * 0.84 + 0.032) * s.shoulders) / 100, 0.142, 0.25)
  const arms = body.arms,
    legs = body.legs
  const adjust = (chains, w, y, lengths) => {
    chains.forEach(([a, b, c], i) => {
      const ab = b.clone().sub(a).normalize()
      const bc = c.clone().sub(b).normalize()
      if (chains === arms && ab.y < -0.84 && bc.y < -0.78) {
        ab.x = (i ? -1 : 1) * max(abs(ab.x), 0.25)
        bc.x = (i ? -1 : 1) * (pleat ? 0.16 : 0.045)
        if (pose.gesture === 'Relax') {
          ab.z += i ? -0.06 : 0.025
          bc.z += i ? 0.06 : -0.04
          bc.x += i ? -0.015 : -0.07
        }
      }
      ab.setLength(lengths[0] * k)
      bc.setLength(lengths[1] * k)
      a.set(i ? -w : w, chains === arms ? y - 0.013 : y, 0)
      b.copy(a).add(ab)
      c.copy(b).add(bc)
    })
  }
  adjust(arms, shoulder, 0.33, [0.304, 0.262])
  adjust(legs, min(0.127, hips * 0.505), -0.17, [0.428, 0.414])
  // Keep the neck and head rigid as stature changes.
  head.position.y += (k - 1) * 0.13
  const furrow = (s.folds / 62) * (1.28 - 0.008 * s.stiffness)
  const hem = pleat ? (d?.chest ? 0.008 : 0.04) : (d ? d.length - 38 : s.length) / 100
  const torso = (a, t) => {
    const y = mix(0.382, -hem, t)
    const u = sin(a),
      q = cos(a)
    let radius = profile(
      [
        [-0.97, hips + 0.095],
        [-0.32, hips + 0.045],
        [-0.17, hips + 0.032],
        [-0.075, mix(waist, hips, 0.7) + 0.016],
        [0, waist],
        [0.11, mix(waist, chest, 0.48)],
        [0.214, chest],
        [0.298, chest + 0.01],
        [0.32, shoulder + 0.02],
        [0.349, shoulder + 0.009],
        [0.362, 0.139],
        [0.371, 0.105],
        [0.382, 0.068],
      ],
      y,
    )
    if (d && g === 6 && y < 0) {
      radius = max(
        mix(waist, d.hem / 550, -y / hem),
        mix(waist, max(s.hips / 550 + 0.033, 0.204), T.MathUtils.smoothstep(-y, 0, 0.165)),
      )
    }
    const ripple =
      (0.0034 * flow * sin(13 * a + 6 * y) +
        0.0028 * sin(7 * a - 4 * y) +
        0.0015 * sin(62 * y + 3 * sin(a * 3))) *
      furrow
    const extra = puff ? 0.021 + 0.021 * abs(sin(PI * t * 6)) ** 0.42 : 0
    const r =
      radius + extra + ripple - (split ? 0.031 * T.MathUtils.smoothstep(y, 0.206, 0.303) : 0)
    const cap = profile(
      [
        [0.28, chest * 0.72],
        [0.34, 0.108],
        [0.38, 0.073],
      ],
      y,
    )
    const z =
      mix(radius * 0.72, cap, T.MathUtils.smoothstep(y, 0.245, 0.306)) +
      ripple +
      extra +
      0.015 * max(0, q) * Math.exp(-((y - 0.204) ** 2) * 95)
    return v(u * r, y + 0.005 * t * sin(a * 3), z * q)
  }
  if (split) {
    const seam = (a, y) => {
      const p = torso(a, (0.382 - y) / (0.382 + hem))
      return p.add(v(0.001 * sin(a), 0.0006, 0.001 * cos(a)))
    }
    ring(root, capStudy.thread, (a) => seam(a, 0.242), 0.00085)
    for (const side of [-1, 1])
      for (const back of [0, PI]) {
        const path = Array.from({ length: 64 }, (_, i) => {
          const y = mix(0.378, -hem, i / 63)
          const a =
            0.68 +
            0.34 * T.MathUtils.smoothstep(y, 0.14, 0.25) +
            0.08 * T.MathUtils.smoothstep(-y, 0.025, 0.16)
          return seam(back + side * a, y)
        })
        pipe(root, capStudy.thread, path, 0.00084)
      }
  }
  const bodice = surface(root, textile(shirt, g === 6 ? 'tee' : 'body'), 104, 80, torso)
  if (g !== 4) inspect?.(bodice, 104, 'body')
  ring(root, shirt, (a) => torso(a, 1), 0.0035)
  const collarHeight =
    d?.neck != null ? [0.009, 0.032, 0.023][d.neck] : puff || g === 0 ? 0.046 : 0.014
  const collarMat = pieces && g !== 4 ? material(colors.neck) : shirt
  const collar = (a, t) => {
    const r = 0.056 + 0.016 * t ** 1.6 + 0.0012 * sin(9 * a + t * 1.8)
    return v(
      r * sin(a),
      0.382 + collarHeight * (1 - t) - 0.007 * max(0, cos(a)),
      (r + 0.006) * cos(a),
    )
  }
  surface(root, collarMat, 72, 10, collar)
  ring(root, collarMat, (a) => collar(a, 0), 0.0016)
  ring(root, collarMat, (a) => collar(a, 0.9), 0.001)
  surface(root, trim, 72, 6, (a, t) => collar(a, 0).lerp(v(0, 0.373, 0), t))
  if (suit || coat || g === 4 || d?.neck === 2) {
    const lapel = (side, u, t) => {
      const a = side * (mix(0.04, 0.83, u) * (1 - t) + t * (0.04 + u * 0.064))
      const pos = torso(a, (0.019 + t * (g === 4 || d?.neck === 2 ? 0.114 : 0.28)) / (0.382 + hem))
      pos.z += 0.009 + 0.014 * sin(PI * u)
      return pos
    }
    for (const side of [-1, 1])
      surface(
        root,
        pieces && g !== 4 ? material(colors.neck) : g === 4 ? ivory : trim,
        18,
        32,
        (a, t) => lapel(side, a / tau + 0.5, t),
      )
  }
  if ((g !== 6 && g !== 2) || d?.front) {
    const edge = Array.from({ length: 60 }, (_, i) => torso(0, i / 59).add(v(0, 0, 0.003)))
    pipe(root, puff || g === 0 ? leather : shirt, edge, 0.0045)
    for (let j = 0; j < 7; j++) {
      const pos = torso(0, 0.17 + 0.117 * j)
      if (g === 0 || puff) {
        if (j > 0) break
        pos.y += 0.042
      }
      oval(root, g === 4 ? ivory : gold, pos.x, pos.y, pos.z + 0.007, 0.007, 0.007, 0.004)
    }
  }
  const hand = assets.hand(s.grip / 100, s.fingers)
  const armFit = clamp(s.chest / 93, 0.88, 1.15) * (0.96 + s.ease * 0.009)
  arms.forEach((chain, i) =>
    sleeve(
      root,
      chain,
      sleeves,
      skin,
      armFit,
      d?.sleeve ? min(1, d.sleeve / (56.6 * k)) : s.sleeve / 100,
      puff,
      false,
      hand,
      i ? -1 : 1,
      furrow,
      d?.sleeve ? d : null,
      g === 4 ? null : inspect,
      capStudy,
    ),
  )
  const lowerFit = clamp(s.hips / 98, 0.86, 1.26)
  legs.forEach((chain, i) =>
    sleeve(
      root,
      chain,
      pants,
      skin,
      lowerFit,
      pleat ? 0 : 1,
      false,
      true,
      null,
      i ? -1 : 1,
      furrow,
    ),
  )
  if (!pleat && hem < 0.27)
    surface(root, trousers, 72, 28, (a, t) => {
      const r = profile(
        [
          [0, waist * 0.93],
          [0.67, hips],
          [0.8, hips + 0.002],
          [1, hips * 0.94],
        ],
        t,
      )
      return v(r * sin(a) * 0.91, -0.247 * t, 0.62 * r * cos(a))
    })
  if (pleat && d) {
    const band = pieces ? material(colors.belt) : trim
    surface(root, band, 80, 8, (a, t) =>
      v((waist + 0.014) * sin(a), 0.016 - 0.032 * t, (waist * 0.76 + 0.014) * cos(a)),
    )
  } else if (pleat || coat) {
    const beltRadius = max(waist, s.waist / 550) + 0.023
    surface(root, leather, 80, 6, (a, t) =>
      v(beltRadius * sin(a), 0.024 - 0.059 * t, (beltRadius * 0.75 + 0.004) * cos(a)),
    )
    mesh(root, new T.BoxGeometry(0.059, 0.036, 0.011), gold, v(0, 0.003, beltRadius * 0.75 + 0.011))
    mesh(
      root,
      new T.BoxGeometry(0.042, 0.022, 0.014),
      leather,
      v(0, 0.003, beltRadius * 0.75 + 0.011),
    )
  }
  const moving = []
  if (pleat) {
    const length = (d ? d.length - (g === 2 ? 38 : 0) : s.length) / 100
    const rows = 58,
      cols = 152
    const neutral = strain ? new Float32Array((rows + 1) * (cols + 1) * 3) : null
    const centers = Array.from({ length: rows + 1 }, (_, j) =>
      legs.map(([a, b, c]) => {
        const depth = max(0, ((j / rows) * length - 0.17) / k)
        return depth < 0.428
          ? a.clone().lerp(b, depth / 0.428)
          : b.clone().lerp(c, (depth - 0.428) / 0.414)
      }),
    )
    const shape = (a, t, j) => {
      const side = sin(a),
        front = cos(a)
      const fold =
        furrow *
        (d?.fall === 0 ? 0.12 : 1) *
        (0.003 + 0.011 * t) *
        Math.asin(0.979 * sin(a * (g === 4 ? 19 : 29) + 0.43 * t + 0.45 * sin(6 * a + 1.6 * t)))
      const r = d
        ? mix(
            mix(waist, hips + 0.007, T.MathUtils.smoothstep(t * length, 0, 0.18)),
            d.hem / 556,
            Math.max(0, (t * length - 0.18) / (length - 0.18)) ** 1.24,
          ) + fold
        : mix(
            max(waist, s.waist / 550),
            hips + 0.022,
            T.MathUtils.smoothstep(t * length, 0, 0.18),
          ) +
          fold +
          t * t * s.flare * 0.00152
      const p = v(
        r * side,
        -length * t - ((d?.drop || 0) / 200) * (1 + side) * t * t - 0.005 * sin(a * 5) * t * t,
        (r * 0.76 + fold * 0.3) * front,
      )
      if (neutral) p.toArray(neutral, (j * (cols + 1) + Math.round((a / tau + 0.5) * cols)) * 3)
      for (let i = 0; i < 2; i++) {
        const leg = centers[j][i]
        const bias = (i ? -1 : 1) * side
        const influence =
          T.MathUtils.smoothstep(t * length, 0.04, 0.26) *
          T.MathUtils.smoothstep(bias + front * Math.sign(leg.z) * 0.54, -0.74, 0.62)
        p.x += (leg.x - legs[i][0].x) * influence
        p.z += leg.z * influence
        p.y += max(0, leg.y + t * length) * influence
      }
      return p
    }
    const lower = surface(root, textile(cloth, d?.fall === 0 ? 'tee' : 'skirt'), cols, rows, shape)
    inspect?.(lower, cols, 'skirt', neutral)
    moving.push(lower)
    if (g === 2) moving.push(bodice)
  } else {
    // Let the hem of the jacket or tee move under the same wind control.
    moving.push(bodice)
  }
  // Spring-mass hem motion and localized pull. The rest silhouette comes from the posed legs.
  const fabrics = moving.map((m) => ({ m, rest: m.geometry.attributes.position.array.slice() }))
  let offset = 0,
    speed = 0,
    last = 0
  const step = (t, drag) => {
    const dt = min(0.04, t - last)
    last = t
    const gust =
      ((flow * s.wind) / 100) *
      (pleat ? 0.17 : 0.039) *
      (0.48 + 0.39 * sin(2.1 * t) + 0.2 * cos(3.8 * t))
    speed += ((gust - offset) * 55 - speed * (10 - flow * 4)) * dt
    offset += speed * dt
    for (const { m, rest } of fabrics) {
      const { position, uv } = m.geometry.attributes
      for (let i = 0; i < position.count; i++) {
        const j = 3 * i,
          x = rest[j],
          y = rest[j + 1],
          z = rest[j + 2]
        const influence = (1 - uv.getY(i)) ** (pleat ? 2 : 4)
        const w =
          (m === bodice && pleat ? 0 : offset) *
          influence *
          (1 + 0.22 * sin(t * 3 - x * 21 - z * 12))
        let weight = 0
        if (drag)
          weight =
            Math.exp(-((x - drag.at.x) ** 2 + (y - drag.at.y) ** 2 + (z - drag.at.z) ** 2) * 34) *
            min(1, influence * 14)
        position.setXYZ(
          i,
          x + w + (drag?.shift.x || 0) * weight,
          y + abs(w) * 0.27 + (drag?.shift.y || 0) * weight,
          z + w * 0.14 + (drag?.shift.z || 0) * weight,
        )
      }
      position.needsUpdate = true
      inspected.get(m)?.()
      m.geometry.computeVertexNormals()
    }
  }
  if (pose.category === 'Reclining') root.rotation.x = -PI / 2
  root.updateMatrixWorld(true)
  const box = new T.Box3().setFromObject(root, true)
  root.position.y = -box.min.y
  root.updateMatrixWorld(true)
  if (inspect && !root.children.some((m) => m.material === cloth)) {
    cloth.map?.dispose()
    cloth.dispose()
  }
  return { root, step, moving, head, pins: capStudy?.pins, box: box.translate(root.position) }
}
export function disposeLook(root) {
  const mats = new Set(),
    geos = new Set()
  root.traverse((o) => {
    if (o.isMesh) {
      geos.add(o.geometry)
      mats.add(o.material)
    }
  })
  for (const m of mats) {
    m.map?.dispose()
    m.dispose()
  }
  for (const g of geos) g.dispose()
  root.removeFromParent()
}
