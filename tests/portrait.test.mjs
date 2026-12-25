import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { avatarKeys, fresh, validate, pick } from '../src/look.js'
import { faceKeys, faceRanges, mood, moods } from '../src/performance.js'
import { portraitRig } from '../src/portrait-rig.js'

test('legacy expressions remain symmetric and every pose can be saved as an avatar', () => {
  const old = validate({ smile: 41, brow: -33, wink: 96, blink: 2 })
  assert.equal(old.smileRight, 41)
  assert.equal(old.browRight, -33)
  assert.equal(old.blink, 2)
  for (const name in moods) {
    const values = mood(name)
    const next = validate(pick({ ...fresh(), ...values }, avatarKeys))
    assert.deepEqual(pick(next, faceKeys), values)
  }
  for (const [key, [lo, hi]] of Object.entries(faceRanges)) {
    assert.throws(() => validate({ [key]: lo - 1 }))
    assert.throws(() => validate({ [key]: hi + 1 }))
    assert.throws(() => validate({ [key]: 0.5 }))
  }
})
test('the head turns independently of the collar and a one-sided smile lifts only one corner', () => {
  const geo = new T.BufferGeometry()
  const attr = new T.Float32BufferAttribute(
    [-0.026, -0.063, 0.098, 0.026, -0.063, 0.098, 0, -0.195, 0.014],
    3,
  )
  geo.setAttribute('position', attr)
  const rest = attr.array.slice()
  const hair = new T.Object3D()
  const apply = portraitRig(geo, rest, hair)
  apply({ ...fresh(), smile: 80 })
  assert.ok(attr.getY(1) > rest[4] + 0.004)
  assert.equal(attr.getY(0), rest[1])
  apply({ ...fresh(), yaw: 22, roll: 14, pitch: -9 })
  assert.ok(attr.getX(1) > rest[3])
  assert.deepEqual(attr.array.slice(-3), rest.slice(-3))
  apply(fresh())
  assert.deepEqual(attr.array, rest)
})
