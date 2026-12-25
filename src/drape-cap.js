import * as T from 'three'
import { capDimensions } from './cap.js'
const { sin, cos, PI, max, min } = Math
const { lerp, smoothstep } = T.MathUtils
const v = (...a) => new T.Vector3(...a)

// Match the two panel notches to the free edges of the shoulder cutout.
// Rings are carried along the posed arm by a parallel-transport frame.
export function drapeCap({
  root,
  d,
  chain,
  path,
  side,
  fit,
  mat,
  thread,
  inspect,
  surface,
  pipe,
  folds,
}) {
  const [a] = chain
  const { width, height, notch, hem, length, opening } = capDimensions(d)
  const split = notch / width
  const axis = path.getTangentAt(0)
  const outer = v(side, 0, 0).addScaledVector(axis, -axis.x * side)
  if (outer.lengthSq() < 0.025) outer.set(0, 1, 0).addScaledVector(axis, -axis.y)
  outer.normalize()
  const arc = path.getLength()
  const frames = []
  const intervals = 72
  let last = axis
  for (let i = 0; i <= intervals; i++) {
    const t = i / intervals,
      down = path.getTangentAt(t)
    outer.applyQuaternion(new T.Quaternion().setFromUnitVectors(last, down))
    frames.push({
      center: path.getPointAt(t),
      out: outer.clone(),
      front: v().crossVectors(down, outer).multiplyScalar(side),
    })
    last = down
  }
  const crown = -0.05
  const end = min(arc, crown + length / 100)
  const cut = crown + opening / 100
  function point(sign, u, along) {
    const offset = max(0, (along / arc) * intervals)
    const j = min(intervals - 1, Math.floor(offset))
    const here = frames[j],
      next = frames[j + 1]
    const f = offset - j
    const p = here.center.clone().lerp(next.center, f)
    if (along < 0) p.addScaledVector(axis, along)
    const t = (along - crown) / (end - crown)
    const top = smoothstep(t, 0, 0.25)
    const ease = 1 - smoothstep(t, 0.14, 1)
    const clearance = (0.05 - 0.021 * smoothstep(along, 0.14, 0.56)) * fit + 0.002
    const radius = lerp(hem, width, ease) / (100 * PI)
    const base = max(clearance, radius) * lerp(0.66, 1, top)
    const angle = sign * PI * u
    const drape = folds * 0.0025 * sin(angle * 8 + 2 * t) * sin(t * PI)
    const raise = 0.0014 * d.spread * ease * (1 - top)
    p.addScaledVector(here.out.clone().lerp(next.out, f), (base + drape) * cos(angle))
    p.addScaledVector(here.front.clone().lerp(next.front, f), (base + drape) * sin(angle))
    p.addScaledVector(axis, -raise)
    return p
  }
  const edge = (u) => crown + (height / 100) * smoothstep(u, split, 1)
  const sew = (name, fn, r = 0.00095) => {
    const line = pipe(
      root,
      thread,
      Array.from({ length: 37 }, (_, i) => fn(i / 36)),
      r,
    )
    line.name = name
  }
  const shoulders = []
  for (const sign of [1, -1]) {
    const part = sign === 1 ? 'capFront' : 'capBack'
    const group = new T.Group()
    group.name =
      (side === 1 ? 'Left ' : 'Right ') + (sign === 1 ? 'front' : 'back') + ' sleeve panel'
    root.add(group)
    const panel = (start, stop, top, cols) => {
      const mesh = surface(group, mat, cols, 40, (angle, t) => {
        const u = lerp(start, stop, angle / (2 * PI) + 0.5)
        return point(sign, u, lerp(top(u), end, t))
      })
      const uv = mesh.geometry.attributes.uv
      for (let i = 0; i < uv.count; i++) {
        const u = lerp(start, stop, uv.getX(i))
        const t = lerp(top(u), end, 1 - uv.getY(i))
        uv.setXY(i, sign === 1 ? u : 1 - u, 1 - (t - crown) / (end - crown))
      }
      mesh.name = group.name + (start === 0 ? ' outer' : ' inner')
      inspect?.(mesh, cols, part)
    }
    panel(0, split, () => cut, 20)
    panel(split, 1, edge, 36)
    const upper = (u) => point(sign, u, edge(u))
    // Continue the inner cap into the armhole. The upper edges around
    // the opening are free, including when the opposite arm is bare.
    const join = (u, t) => {
      const p = upper(u)
      const q = a
        .clone()
        .add(
          v(-side * 0.049, lerp(0.022, -0.085, smoothstep(u, split, 1)), sign * 0.03 * sin(u * PI)),
        )
      return p.lerp(q, t).addScaledVector(axis, -0.006 * sin(PI * t))
    }
    const yoke = surface(group, mat, 36, 8, (angle, t) =>
      join(lerp(split, 1, angle / (2 * PI) + 0.5), t),
    )
    yoke.name = group.name + ' return'
    inspect?.(yoke, 36, part)
    shoulders.push(join)
    if (opening) {
      sew('Shoulder opening', (t) => point(sign, t * split, cut), 0.0014)
      sew('Cap notch', (t) => point(sign, split, lerp(crown, cut, t)), 0.0014)
      sew('Shoulder seam', (t) => join(split, t))
    }
    sew('Sleeve hem', (t) => point(sign, t, end), 0.0015)
    sew('Hem topstitch', (t) => point(sign, t, end - 0.009), 0.00055)
    sew('Armscye', (t) => upper(lerp(split, 1, t)))
  }
  // Close the shoulder return across the two panel tips so the crown
  // follows the armhole, including at zero opening.
  for (const sign of [1, -1]) {
    const join = shoulders[sign === 1 ? 0 : 1]
    const top = (u, t) => {
      const edge = join(split, t)
      const ridge = edge.clone().lerp(shoulders[sign === 1 ? 1 : 0](split, t), 0.5)
      return edge.lerp(ridge, u).addScaledVector(axis, -(0.006 + 0.004 * t) * sin((PI * u) / 2))
    }
    const bridge = surface(root, mat, 16, 12, (a, t) => top(a / (2 * PI) + 0.5, t))
    const id = sign === 1 ? 'capFront' : 'capBack'
    inspect?.(bridge, 16, id)
    bridge.name = 'Crown return'
    if (opening) sew('Shoulder binding', (t) => top(t, 0), 0.00135)
    else {
      const closure = surface(root, mat, 20, 10, (a, t) => {
        const u = a / (2 * PI) + 0.5
        return point(sign, (1 - u) * split, crown).lerp(top(u, 0), t)
      })
      closure.name = 'Closed shoulder'
      inspect?.(closure, 20, id)
    }
  }
  sew('Outer sleeve seam', (t) => point(1, 0, lerp(cut, end, t)), 0.00088)
  return { side, opening: point(1, 0.24, cut), spread: point(1, 0.02, lerp(cut, end, 0.42)) }
}
