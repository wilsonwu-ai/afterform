import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { poses, rig } from '../src/figure.js'
import { dxf, panels } from '../src/pattern.js'
import { depth } from '../src/relief.js'

test('all combinations are distinct and preserve segment lengths', () => {
  assert.equal(poses.length, 528)
  assert.equal(new Set(poses.map((p) => JSON.stringify(rig(p)))).size, 528)
  for (const p of poses) {
    const body = rig(p)
    for (const [key, a, b] of [
      ['arms', 0.296, 0.257],
      ['legs', 0.428, 0.423],
    ]) {
      for (const [start, mid, end] of body[key]) {
        assert.ok(Math.abs(start.distanceTo(mid) - a) < 1e-6)
        assert.ok(Math.abs(end.distanceTo(mid) - b) < 1e-6)
      }
    }
  }
})
test('hand data has normalized bone weights and no open edges except the forearm cut', () => {
  const { buffer, byteOffset, byteLength } = readFileSync('public/hand.bin')
  const data = buffer.slice(byteOffset, byteOffset + byteLength)
  const [n, count] = new Uint32Array(data, 0, 2)
  const points = new Float32Array(data, 248, n * 4)
  const indices = new Uint8Array(data, 248 + 16 * n, n * 4)
  const skin = new Uint16Array(data, 248 + 20 * n, n * 4)
  const faces = new Uint16Array(data, 248 + 28 * n, count)
  assert.ok(points.every(Number.isFinite) && indices.every((i) => i < 17))
  for (let i = 0; i < skin.length; i += 4)
    assert.ok(Math.abs(skin[i] + skin[i + 1] + skin[i + 2] + skin[i + 3] - 65535) <= 2)
  const edges = new Map()
  for (let k = 0; k < faces.length; k++) {
    const a = faces[k],
      b = faces[k % 3 === 2 ? k - 2 : k + 1]
    const key = Math.min(a, b) * n + Math.max(a, b)
    edges.set(key, (edges.get(key) ?? 0) + 1)
    assert.ok(a !== b && a < n)
  }
  for (const [edge, uses] of edges)
    if (uses !== 2) {
      assert.equal(uses, 1)
      assert.ok(points[4 * (edge % n) + 1] > 1.6)
    }
})
test('pattern example matches DXF export and uses two separated panels', () => {
  assert.equal(dxf(620, 0.86), readFileSync('examples/skirt.dxf', 'utf8'))
  for (const size of [330, 940]) {
    const [a, b] = panels(size, 1.45)
    assert.equal(a[1][0] - a[0][0], 396)
    assert.equal(b[3][0] - a[2][0], 90)
    assert.equal(b[0][1], size)
  }
})
test('silhouette depth is zero outside, symmetric and positive inside', () => {
  const mask = new Uint8Array(49).fill(1)
  const field = depth(mask, 7, 7)
  assert.equal(field[0], 0)
  assert.equal(field[24], 3)
  assert.equal(field[22], field[26])
  mask[24] = 0
  assert.equal(depth(mask, 7, 7)[24], 0)
})
