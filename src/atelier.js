import './atelier.css'
import {
  blocks,
  names,
  styles,
  details,
  blockFor,
  fields,
  limits,
  draftFor,
  patchFor,
  checks,
  edit,
  describe,
  csvSpec,
  round,
} from './spec.js'
import { drawing } from './pieces.js'
import { textiles } from './look.js'
import { columns, identify, readSpec, parsePack } from './techpack.js'

const options = (items) =>
  Object.entries(items)
    .map(([id, name]) => '<option value="' + id + '">' + name + '</option>')
    .join('')
const buttons = (items, attr) =>
  items.map(([k, name]) => '<button data-' + attr + '="' + k + '">' + name + '</button>').join('')
const starters = [
  [6, 'Shirt'],
  [2, 'Dress'],
  [4, 'Skirt'],
]
const blockSelect =
  '<label>Garment<select id="import-block">' + options(blocks) + '</select></label>'
export const panel = `
<div class="row-title"><h3>Pattern studio</h3><button id="import-pack" class="solid">Tech pack ↑</button></div>
<input id="pack-file" type="file" accept=".csv,.tsv,.xlsx,.pdf" hidden>
<div class="choices blocks">${buttons(starters, 'block')}<button id="photo-draft">Photo ↑</button></div>
<input id="draft-image" type="file" accept="image/png,image/jpeg,image/webp" hidden>
<div class="actions draft-shortcuts"><button id="body-block">Fit to avatar</button><button id="map-pieces" aria-pressed="false">Map pieces</button></div><div id="small-board"></div>
<p id="block-note"></p>
<form id="instructions"><input aria-label="Pattern edit" placeholder="Try “hem +10 cm”"><button class="solid">Apply</button></form>
<output id="draft-status" role="status"></output>
<div id="modifiers"></div>
<div class="row-title"><h3>Finished measurements</h3><small>cm</small></div>
<div class="measure-grid" id="dimensions"></div>
<p id="draft-checks"></p>
<div class="actions"><button id="get-spec">Spec CSV ↓</button><button id="get-svg">Pattern SVG ↓</button><button id="sample-pack">Sample pack ↓</button></div>
<p>Design study only. Check seam lengths and add allowances before cutting. Photo and tech pack files stay on this device.</p>
<details id="construction"><summary>Assembly notes</summary><ol></ol></details>
<details id="edits"><summary>Revision history</summary><div></div></details>`
export const board = `<div id="board">
<div class="pair"><b>Pattern pieces</b><button id="expand-sheet">Enlarge ↗</button></div>
<div id="paper"></div>
<div id="board-info"><span></span><div class="pair"><button id="undo-piece">Undo</button><button id="redo-piece">Redo</button><button id="strain" aria-pressed="false">Stretch map</button></div></div>
</div>`
export const dialogs = `
<dialog id="sheet-dialog" class="draft-dialog"><div class="pair"><h2>Pattern pieces</h2><button data-close>Done</button></div><div></div><p>Grain arrows and design lines · No allowances</p></dialog>
<dialog id="review" class="draft-dialog">
<div class="pair"><h2>Review tech pack</h2><button data-close>Cancel</button></div>
<p id="pack-name"></p>
<div class="pack-options">${blockSelect}<label>Sheet / page<select id="pack-page"></select></label><label>Size column<select id="pack-col"></select></label><label>Unmarked units<select id="pack-unit"><option>cm</option><option>in</option><option>mm</option></select></label></div>
<p id="pack-summary"></p>
<form><div id="pack-values" class="measure-grid"></div><p id="pack-warnings"></p><button class="solid">Apply to model</button></form>
</dialog>
<dialog id="trace" class="draft-dialog"></dialog>`
function inputs(g, d, attr) {
  return fields(g)
    .map((k) => {
      const [lo, hi] = limits(g, k)
      return (
        '<label>' +
        names[k][0] +
        '<input type="number" step="0.1" min="' +
        lo +
        '" max="' +
        hi +
        '" value="' +
        d[k] +
        '" required data-' +
        attr +
        '="' +
        k +
        '"><small></small></label>'
      )
    })
    .join('')
}
export function atelier({ $, all, get, apply, download, message, stretch, mapping }) {
  const undo = [],
    redo = []
  let active = '',
    layout = '',
    sheets = [],
    prev = null
  const current = () => blockFor(get())
  const panel = $('[data-panel="pattern"]')
  const wide = matchMedia('(min-width: 1080px)')
  function placement() {
    const open = !panel.hidden
    $('#board').hidden = !open
    $('.salon').classList.toggle('drafting', open && wide.matches)
    const slot = wide.matches ? $('.salon') : $('#small-board')
    if ($('#board').parentNode !== slot) slot.append($('#board'))
    if (open) render()
  }
  wide.addEventListener('change', placement)
  function status(t = '') {
    $('#draft-status').value = t
  }
  function change(g, d, reason, color, opts = {}) {
    const s = get()
    const next = patchFor(g, d)
    const before = draftFor(s),
      prevG = current()
    const deltas = Object.keys(d)
      .filter((k) => d[k] !== before[k])
      .map(
        (k) =>
          (names[k] || styles[k])[0] +
          ' ' +
          (k in before ? describe(k, before[k]) + ' → ' : '') +
          describe(k, d[k]),
      )
    const label = reason + (prevG === g && deltas.length ? ' · ' + deltas.join(', ') : '')
    undo.unshift({ look: s, label })
    if (undo.length > 24) undo.pop()
    redo.length = 0
    status(reason)
    apply({ ...next, ...opts, ...(color ? { color, print: null } : {}) })
  }
  function travel(from, to) {
    if (!from.length) return
    const { look, label } = from.shift()
    to.unshift({ look: get(), label })
    status((from === undo ? 'Undid ' : 'Restored ') + label)
    apply(look, true)
  }
  $('#undo-piece').onclick = () => travel(undo, redo)
  $('#redo-piece').onclick = () => travel(redo, undo)
  $('#body-block').onclick = () => {
    const s = get(),
      g = current(),
      d = draftFor(s)
    d.waist = s.waist + (g === 6 ? 14 : 4)
    if (g !== 4) d.chest = s.chest + 8
    if (g !== 6) d.hips = s.hips + 6
    d.hem = Math.max(d.hem, s.hips + 8)
    change(g, d, 'Sized to avatar')
  }
  $('#map-pieces').onclick = (e) => {
    const on = e.target.getAttribute('aria-pressed') !== 'true'
    if (on && $('#strain').getAttribute('aria-pressed') === 'true') $('#strain').click()
    if (on && !get().draft) change(current(), draftFor(get()), 'Mapped pattern')
    e.target.setAttribute('aria-pressed', on)
    mapping(on)
    render()
  }
  $('#strain').onclick = (e) => {
    if ($('#map-pieces').getAttribute('aria-pressed') === 'true') $('#map-pieces').click()
    if (!get().draft && e.target.getAttribute('aria-pressed') !== 'true')
      change(current(), draftFor(get()), 'Fixed measurements')
    const on = e.target.getAttribute('aria-pressed') !== 'true'
    e.target.setAttribute('aria-pressed', on)
    stretch(on)
  }
  function reset() {
    undo.length = redo.length = 0
    status()
    active = ''
  }
  function start(g) {
    const s = get(),
      d = draftFor(s, g)
    if (g === 6 && !s.draft) Object.assign(d, { front: 1, neck: 2 })
    change(g, d, blocks[g] + ' block')
  }
  for (const b of all('[data-block]')) b.onclick = () => start(+b.dataset.block)
  function render(pinned = prev) {
    prev = pinned
    if (panel.hidden) return
    const s = get(),
      g = current(),
      d = draftFor(s)
    const before = pinned || undo[0]?.look
    const base = before && g === blockFor(before) ? draftFor(before) : null
    $('#undo-piece').disabled = !undo.length
    $('#redo-piece').disabled = !redo.length
    $('#block-note').textContent = s.draft
      ? 'Fixed size · ' + textiles[s.fabric][0] + ' · Full circumferences in cm.'
      : 'First edit creates a fixed-size ' +
        blocks[g].toLowerCase() +
        ' from this look. Import XLSX, CSV or text PDF.'
    for (const b of all('[data-block]')) b.setAttribute('aria-pressed', +b.dataset.block === g)
    $('#paper').innerHTML = drawing(g, d, base, active, false, true)
    if ($('#map-pieces').getAttribute('aria-pressed') === 'true')
      for (const piece of all('#paper [data-piece]'))
        piece.querySelector('path').setAttribute('fill', piece.dataset.tint)
    $('#board-info span').textContent = base
      ? 'Dashed lines · ' + (pinned ? 'Pinned look' : 'Previous revision')
      : 'Drag a dot to resize · Tap a piece to locate it'
    if (layout !== g) {
      layout = g
      $('#dimensions').innerHTML = inputs(g, d, 'dim')
      $('#modifiers').innerHTML = details(g)
        .map(
          (k) =>
            '<h3>' +
            styles[k][0] +
            '</h3><div class="choices" data-type="' +
            k +
            '">' +
            buttons(
              styles[k].slice(1).map((v, i) => [i, v]),
              'style-id',
            ) +
            '</div>',
        )
        .join('')
    }
    for (const b of all('[data-style-id]'))
      b.setAttribute('aria-pressed', d[b.parentElement.dataset.type] === +b.dataset.styleId)
    for (const input of all('[data-dim]')) {
      const k = input.dataset.dim
      if (document.activeElement !== input || Number(input.value) !== d[k]) input.value = d[k]
      const delta = base ? round(d[k] - base[k]) : 0
      input.nextElementSibling.textContent = delta ? (delta > 0 ? '+' : '') + delta : ''
    }
    const warnings = checks(s, d)
    $('#draft-checks').textContent =
      warnings.join(' ') || 'Check the silhouette from the side and back before sampling.'
    $('#draft-checks').classList.toggle('warning', !!warnings.length)
    const steps = []
    if (g !== 4) {
      if (d.front) steps.push('Finish the button plackets on the two front pieces.')
      steps.push(
        'Join shoulder seams and attach the ' +
          ['neck band', 'stand', 'point collar'][d.neck] +
          '.',
      )
      steps.push(
        'Set the ' +
          describe('shape', d.shape).toLowerCase() +
          ' sleeves and close underarm and side seams.',
      )
      if (d.shape === 2) steps.push('Gather the sleeves into ' + d.cuff + ' cm cuffs.')
    }
    if (g !== 6) {
      if (d.fall) steps.push('Plan pleat intake separately. The diagram shows the finished sweep.')
      steps.push(
        'Match skirt side seams' +
          (d.drop ? ' with the longer side on the wearer’s right' : '') +
          '.',
        g === 4
          ? 'Attach the waistband and plan the closure.'
          : 'Join the skirt to the bodice at the waist.',
      )
    }
    steps.push('Check the ' + d.hem + ' cm hem sweep on a sample before finishing.')
    $('#construction ol').innerHTML = steps.map((t) => '<li>' + t + '</li>').join('')
    $('#edits div').replaceChildren(
      ...(undo.length ? undo.map((x) => x.label) : ['No changes in this session.']).map((label) => {
        const p = document.createElement('p')
        p.textContent = label
        return p
      }),
    )
  }
  $('#dimensions').oninput = (e) => {
    const input = e.target,
      k = input.dataset.dim
    if (!input.checkValidity()) return
    const d = { ...draftFor(get()), [k]: +input.value }
    $('#paper').innerHTML = drawing(current(), d, draftFor(get()), k, false, true)
  }
  $('#dimensions').onchange = (e) => {
    const k = e.target.dataset.dim
    if (!e.target.reportValidity()) {
      status(names[k][0] + ' must be ' + e.target.min + ' to ' + e.target.max + ' cm.')
      e.target.value = draftFor(get())[k]
      return
    }
    active = k
    change(current(), { ...draftFor(get()), [k]: +e.target.value }, names[k][0] + ' updated')
  }
  $('#modifiers').onclick = (e) => {
    const b = e.target.closest('[data-style-id]')
    if (!b) return
    const k = b.parentElement.dataset.type
    active = k === 'shape' ? 'sleeve' : k
    change(current(), { ...draftFor(get()), [k]: +b.dataset.styleId }, b.textContent)
  }
  $('#instructions').onsubmit = (e) => {
    e.preventDefault()
    const input = $('#instructions input')
    try {
      const d = edit(current(), draftFor(get()), input.value)
      change(current(), d, input.value.trim())
      input.value = ''
    } catch (err) {
      status(err.message)
    }
  }
  // Capture on the stable paper element because a drag regenerates the SVG.
  const paper = $('#paper')
  let drag, raf
  paper.onpointerdown = (e) => {
    const handle = e.target.closest('[data-grip]')
    if (!handle || e.button !== 0 || !e.isPrimary) return
    const key = handle.dataset.grip,
      ratio = +handle.dataset.ratio
    const scale = handle.getScreenCTM().a
    drag = {
      key,
      ratio,
      scale,
      start: ratio ? e.clientX : e.clientY,
      original: get(),
      g: current(),
      d: draftFor(get()),
      id: e.pointerId,
    }
    paper.setPointerCapture(e.pointerId)
    e.preventDefault()
  }
  function preview() {
    raf = null
    if (!drag) return
    const { key, d, g, value } = drag
    active = key
    apply(patchFor(g, { ...d, [key]: value }))
    status(names[key][0] + ' · ' + value + ' cm')
  }
  paper.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const { start, scale, ratio, key, g, d } = drag
    const [lo, hi] = limits(g, key)
    drag.value = round(
      Math.min(
        hi,
        Math.max(lo, d[key] + (((ratio ? e.clientX : e.clientY) - start) * (ratio || 1)) / scale),
      ),
    )
    if (!raf) raf = requestAnimationFrame(preview)
  }
  paper.onlostpointercapture = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const { original, d, key, value } = drag
    if (raf) {
      cancelAnimationFrame(raf)
      preview()
    }
    drag = null
    if (value == null || d[key] === value) return
    undo.unshift({ look: original, label: names[key][0] + ' · ' + d[key] + ' → ' + value + ' cm' })
    undo.splice(24)
    redo.length = 0
    render()
  }
  const sheet = $('#sheet-dialog')
  $('#expand-sheet').onclick = () => {
    sheet.children[1].innerHTML = drawing(current(), draftFor(get()), null, active)
    sheet.showModal()
  }
  function select(e) {
    const piece = e.target.closest('[data-piece]')
    if (!piece) return
    if (sheet.open) sheet.close()
    active = piece.dataset.piece
    if ($('#map-pieces').getAttribute('aria-pressed') !== 'true') $('#map-pieces').click()
    const el = $('[data-dim="' + active + '"]') || $('[data-type="' + active + '"] button')
    el?.focus()
    el?.select?.()
    render()
  }
  for (const el of [$('#paper'), sheet.children[1]]) {
    el.onclick = select
    el.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        select(e)
      }
    }
  }
  for (const b of all('[data-close]')) b.onclick = () => b.closest('dialog').close()
  const csv = (data, name) => download(new File([data], name + '.csv', { type: 'text/csv' }))
  $('#get-spec').onclick = () =>
    csv(
      csvSpec(current(), draftFor(get()), textiles[get().fabric][0], get().color),
      'afterform-spec',
    )
  $('#get-svg').onclick = () =>
    download(
      new File([drawing(current(), draftFor(get()), null, '', true)], 'afterform-draft.svg', {
        type: 'image/svg+xml',
      }),
    )
  $('#sample-pack').onclick = () =>
    csv(
      'Garment,Shirt\nSleeves,Bishop\nNeckline,Point collar\nFront,Buttoned\nMeasurement (cm),S,M,L\nHalf chest,48,52,56\nWaist,82,90,98\nBody length,61,65,69\nHem sweep,100,108,116\nSleeve length,51,54,58\nCuff,21,23,25',
      'afterform-sample',
    )
  const review = $('#review')
  const page = () => sheets[+$('#pack-page').value].data
  const block = () => +$('#import-block').value
  let proposed
  function propose() {
    const g = block(),
      rows = page()
    const col = $('#pack-col').value
    const { found, source, warnings } = readSpec(
      rows,
      g,
      col === '' ? null : +col,
      $('#pack-unit').value,
    )
    proposed = { ...draftFor(get(), g), ...found }
    $('#pack-values').innerHTML = inputs(g, proposed, 'proposal')
    for (const field of all('[data-proposal]')) {
      const label = field.nextElementSibling,
        key = field.dataset.proposal
      label.textContent = source[key] || 'From block'
      label.classList.toggle('from-file', !!source[key])
    }
    const count = Object.keys(source).length
    $('#pack-summary').textContent =
      count +
      ' of ' +
      fields(g).length +
      ' measurements found. Check full widths in cm. ' +
      details(g)
        .map((k) => describe(k, proposed[k]))
        .join(' · ')
    $('#pack-warnings').textContent =
      warnings.join(' ') ||
      'Confirm measurements before applying. Explicit units in the file take priority.'
  }
  function selectPage() {
    const rows = page()
    $('#import-block').value = identify(rows) ?? current()
    const sizes = columns(rows)
    $('#pack-col').replaceChildren(
      ...(sizes.length ? sizes : [['', 'First value']]).map(([i, label]) => new Option(label, i)),
    )
    propose()
  }
  $('#pack-page').onchange = selectPage
  for (const el of all('#pack-unit,#pack-col,#import-block')) el.onchange = propose
  $('#import-pack').onclick = () => $('#pack-file').click()
  $('#pack-file').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    message('Reading tech pack on this device…', true)
    try {
      sheets = await parsePack(file)
      if (!sheets.length) throw Error('Choose a file with measurement rows.')
      $('#pack-name').textContent = file.name
      $('#pack-unit').value = 'cm'
      $('#pack-page').replaceChildren(...sheets.map(({ sheet }, i) => new Option(sheet, i)))
      $('#pack-page').value = sheets.reduce((best, x, i) => {
        const count = (r) => Object.keys(readSpec(r, identify(r) ?? current()).source).length
        return count(x.data) > count(sheets[best].data) ? i : best
      }, 0)
      selectPage()
      review.showModal()
      message('')
    } catch (err) {
      message(err.message || 'Could not read this pack. Try the sample CSV.')
    }
  }
  review.onclose = () => {
    sheets = []
    $('#pack-values').replaceChildren()
    $('#pack-name').textContent = ''
  }
  $('#review form').onsubmit = (e) => {
    e.preventDefault()
    for (const input of all('[data-proposal]')) proposed[input.dataset.proposal] = +input.value
    change(block(), proposed, 'Tech pack applied')
    review.close()
  }
  $('#photo-draft').onclick = () => $('#draft-image').click()
  $('#draft-image').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    try {
      const { trace } = await import('./trace.js')
      await trace($('#trace'), file, get(), change)
    } catch (err) {
      message(err.message)
    }
  }
  return { placement, render, start, reset }
}
