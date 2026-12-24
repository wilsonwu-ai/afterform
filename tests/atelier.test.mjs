import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, validate, person, fitNotes, garmentKeys, pick } from '../src/look.js'
import { fields, edit, patchFor, draftFor, csvSpec, limits } from '../src/spec.js'
import { columns, readSpec } from '../src/techpack.js'
import { drawing } from '../src/pieces.js'
import { inspectGrid } from '../src/inspect.js'
import * as T from 'three'

test('garment dimensions and facial settings survive validation and stay fixed across bodies', () => {
  for (const g of [2, 4, 6]) {
    const draft = draftFor(fresh(), g)
    const state = {
      ...fresh(),
      ...patchFor(g, draft),
      smile: 72,
      room: 2,
      fingers: [10, 20, 40, 60, 80],
    }
    assert.deepEqual(validate(state), state)
    const next = validate({ ...person(1), ...pick(state, garmentKeys) })
    assert.equal(fitNotes(next).waist, draft.waist)
    assert.deepEqual(next.draft, draft)
    assert.equal(next.smile, 0)
    assert.throws(() => validate({ ...state, draft: { ...draft, hem: 9000 } }))
    for (const k of fields(g))
      for (const n of limits(g, k)) {
        const svg = drawing(g, { ...draft, [k]: n }, draft, k)
        assert.doesNotMatch(svg, /undefined|NaN|Infinity/)
      }
  }
})
test('size selection, unit conversion, flat measurements and explicit review of invalid rows', () => {
  const rows = [
    ['Measurement (in)', 'S', 'M', 'L'],
    ['1/2 Chest', 18, 20, 22],
    ['Waist', 31, 32, 33],
    ['Body length (cm)', 60, 64, 68],
    ['Sleeve length', 19, '20 1/2', 22],
    ['Sleeve opening', 8, 9, 10],
    ['Bottom width', 300, 400, 500],
  ]
  assert.deepEqual(columns(rows), [
    [1, 'S'],
    [2, 'M'],
    [3, 'L'],
  ])
  const { found, warnings } = readSpec(rows, 6, 2)
  assert.deepEqual(found, { chest: 101.6, waist: 81.3, length: 64, sleeve: 52.1, cuff: 22.9 })
  assert.equal(warnings.length, 1)
  assert.equal(readSpec([['waist', 742]], 4, null, 'mm').found.waist, 74.2)
})
test('spec sheet export round trip and local command edits', () => {
  for (const g of [2, 4, 6]) {
    const d = draftFor(fresh(), g)
    const csv = csvSpec(g, d, 'Cotton', '#dddddd')
    const { found } = readSpec(
      csv.split('\r\n').map((r) => r.split(',')),
      g,
    )
    assert.deepEqual(found, d)
    assert.equal(edit(g, d, 'hem +10 cm').hem, Math.round((d.hem + 10) * 10) / 10)
    assert.equal(edit(g, d, 'waist 80 cm').waist, 80)
    assert.throws(() => edit(g, d, 'unknown request'))
  }
  const d = draftFor(fresh(), 6)
  assert.equal(edit(6, d, 'Puff sleeves').shape, 1)
  assert.equal(edit(6, d, 'Shorten sleeves by 5 cm').sleeve, Math.round((d.sleeve - 5) * 10) / 10)
})
test('stretch moves between threshold bands and returns to rest', () => {
  const m = new T.Mesh(new T.PlaneGeometry(1, 1))
  const p = m.geometry.attributes.position
  const refresh = inspectGrid(m, 1, p.array.slice(), () => 0, false, 'body')
  const c = m.geometry.attributes.color,
    before = c.getX(0)
  p.setX(1, 0.52)
  refresh()
  assert.ok(c.getX(0) > before)
  p.setX(1, 0.5)
  refresh()
  assert.equal(c.getX(0), before)
})
