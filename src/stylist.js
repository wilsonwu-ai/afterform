import { showcase, showcaseMode } from './show.js'
import { faceKeys, mood } from './performance.js'
import { enableFace, expressions, handles, portraitTools, backdrops } from './expression.js'
import { atelier, panel, board, dialogs } from './atelier.js'
import { blocks, patchFor, draftFor, splitCap } from './spec.js'
import './stylist.css'
import {
  fresh,
  design,
  person,
  people,
  designs,
  textiles,
  skirt,
  fitNotes,
  validate,
  ranges,
  avatarKeys,
  garmentKeys,
  pick,
  fromPattern,
} from './look.js'
import { fitting } from './fitting.js'
import { poses } from './figure.js'
import { photo, views } from './photo.js'
import { save } from './save.js'
import { openTool, contour } from './tools.js'
import { dxf } from './pattern.js'

const host = document.querySelector('#stylist')
const $ = (q) => host.querySelector(q),
  all = (q) => [...host.querySelectorAll(q)]
let state = fresh(),
  pinned = null,
  version = 0,
  libraryVersion = 0
const base = import.meta.env.BASE_URL
const tabs = {
  design: 'Style',
  pattern: 'Pattern',
  avatar: 'Avatar',
  pose: 'Pose',
  saved: 'Wardrobe',
}
const range = (field, title, unit = '', min = ranges[field][0], max = ranges[field][1]) =>
  `<label class="slider">${title}<output data-unit="${unit}"></output><input aria-label="${title}" data-field="${field}" type="range" min="${min}" max="${max}"></label>`
const file = (id, name, accept = 'image/png,image/jpeg,image/webp') =>
  `<button data-file="${id}">${name} ↑</button><input type="file" id="${id}" hidden accept="${accept}">`
const toolbar = (items, prop) =>
  items.map((text, i) => `<button data-${prop}="${i}">${text}</button>`).join('')
const palette = [
  '#ae3325',
  '#e28653',
  '#d7be98',
  '#e6e2d7',
  '#63704a',
  '#537583',
  '#222839',
  '#272629',
  '#825869',
]
const quick = [0, 97, 2, 106, 175, 318]
const modes = ['Front', '¾', 'Side', 'High', 'Low', 'Back']
host.innerHTML = `
<div class="salon">
 <div class="runway">
  <button hidden role="slider" data-pin="opening" aria-label="Shoulder opening in cm" aria-valuemin="0" aria-valuemax="10" title="Drag vertically to adjust shoulder opening">↕</button>
  <button hidden role="slider" data-pin="spread" aria-label="Cap spread in cm" aria-valuemin="0" aria-valuemax="16" title="Drag sideways to spread the cap">↔</button>
  ${handles}${backdrops}
  <div class="caption"><small>FITTING ROOM</small><h1></h1><span></span></div>
  <div class="top-tools"><button id="present-look">Present</button><button id="compare-look">Compare</button><button id="rotate-look" aria-pressed="false">Rotate</button></div>
  <div class="runway-controls"><div class="compare-labels" hidden><span>A · Pinned</span><span>B · Editing</span></div>
    <div class="camera-row">${toolbar(modes, 'angle')}<button id="close-up">Face</button>${portraitTools}</div>
    <small>Drag to orbit · Scroll to zoom · Pull the fabric</small>
  </div>
  <div id="stretch-key" hidden><b>Estimated stretch</b><span>1%+</span><span>5%+</span><span>10%+</span></div>
  <output id="working" role="status">Preparing the fitting room…</output>
 </div>
${board}
</div>
<div class="inspector">
<div class="rail-title"><h2>3D stylist</h2><button id="reset-look">Reset</button></div>
<div class="sty-tabs">${Object.entries(tabs)
  .map(([key, label]) => `<button data-tab="${key}">${label}</button>`)
  .join('')}</div>
<div class="rail-content">
<section data-panel="pattern" hidden>${panel}</section>
<section data-panel="design">
<div class="row-title"><h3>Showroom</h3><div class="choices">${toolbar(['Studio', 'Villa', 'Dusk'], 'room')}</div></div>
<div class="row-title"><h3>Garment</h3><button data-tab="avatar" id="who"></button></div>
<div class="samples cuts">${designs.map(([name], i) => `<button data-cut="${i}" aria-label="${name}"><img alt="" src="${base}cut-${i}.jpg"><span>${name}</span></button>`).join('')}<button id="add-design" class="add"><b>+</b>Import</button></div>
<button id="open-pattern" data-tab="pattern">Draft a pattern or import a tech pack →</button>
<div id="import-design" hidden><p>Apply an image as a repeating fabric print or fit a two-panel skirt pattern in millimeters.</p><div class="actions">${file('fabric-file', 'Print')}${file('pattern-file', 'DXF', '.dxf')}<button id="example-dxf">Sample DXF ↓</button></div></div>
<h3>Fabric</h3>
<div class="swatches">${palette.map((c) => `<button aria-label="Color ${c}" data-dye="${c}" style="--color:${c}"></button>`).join('')}<input type="color" data-field="color" aria-label="Custom color"></div>
<div id="print-settings" hidden>${range('tile', 'Print repeat', '×')}<button id="clear-print">Remove print</button></div>
<div class="choices fabrics">${toolbar(
  textiles.map((t) => t[0]),
  'fabric',
)}</div><p id="hand-feel"></p>
<div class="row-title"><h3>Fit and movement</h3><small id="fit-status"></small></div>
<div class="sliders">${range('ease', 'Waist ease', ' cm')}${range('length', 'Length below waist', ' cm')}${range('sleeve', 'Sleeve length', '%')}${range('flare', 'Flare', '%')}${range('folds', 'Folds', '%')}${range('wind', 'Breeze', '%')}${range('stiffness', 'Stiffness', '%')}</div>
<p id="fit-note"></p>
<div class="actions"><button id="pressure">NeDO dress demo</button><button id="to-drape">Study folds</button></div>
</section>
<section data-panel="avatar" hidden>
<h3>Character</h3>
<div class="samples people">${people.map(([name], i) => `<button data-person="${i}"><i style="background-image:url('${base}studio/${name.toLowerCase()}.webp')"></i><span>${name}</span></button>`).join('')}</div>
<div class="choices">${toolbar(['Sculpt', 'Studio portrait'], 'realism')}</div>
<p id="portrait-note"></p>
${expressions}<h3>Portrait</h3>
<div class="actions">${file('portrait-file', 'Fit headshot')}<button id="default-face">Restore face</button></div>
<p>Use a clear, front-facing adult portrait you have permission to use. Face fitting runs on this device.</p>
<label class="tone">Skin tone<input type="color" data-field="skin"></label>
<h3>Hair</h3><div class="choices">${toolbar(['Fringe', 'Coils', 'Waves', 'Crop'], 'hair')}</div>
<label class="tone">Hair color<input type="color" data-field="hairColor"></label>
<div class="sliders">${range('jaw', 'Jaw width', '%')}${range('shoulders', 'Shoulders', '%')}</div>
<h3>Body measurements</h3>
<div class="sliders">${range('height', 'Stature', ' cm')}${range('chest', 'Chest', ' cm')}${range('waist', 'Waist', ' cm')}${range('hips', 'Hips', ' cm')}</div>
<p>These measurements shape a style preview. They do not predict pressure, comfort or the size to order.</p>
<div class="actions"><button id="head-file">Head GLB ↓</button><button id="expression-file">Face data ↓</button></div>
</section>
<section data-panel="pose" hidden>
<h3>Pose</h3>
<div class="samples stance-grid">${quick.map((i) => `<button data-stance="${i}"><img alt=""><span>${poses[i].gesture} · ${poses[i].stance}</span></button>`).join('')}</div>
<label>All 528 poses<select id="pose-index" data-field="pose">${poses.map((p) => `<option value="${p.id}">${p.gesture} · ${p.stance}</option>`).join('')}</select></label>
<div class="actions"><a href="#poses">Browse pose library →</a></div>
<div class="sliders">${range('grip', 'Hand curl', '%')}</div>
<p><a href="#hands">Pose individual fingers in Hands →</a></p>
<h3>Shading</h3><div class="choices">${toolbar(['Material', 'Line art', 'Notan'], 'study')}</div>
<h3>Lighting</h3><div class="choices">${toolbar(['Studio', 'Side', 'Top', 'Rim'], 'light')}</div>
<p>Try a standing pose and a seated pose before deciding on a hem. Extreme bends may intersect the fabric.</p>
</section>
<section data-panel="saved" hidden>
<h3>Your wardrobe</h3>
<p>Private saves are encrypted in Firestore. This browser keeps the keys. Export a backup before clearing browser data or changing devices.</p>
<div class="actions">${file('look-file', 'Import look', '.json')}<button id="backup">Export look ↓</button></div><div class="actions mobile-export"><button data-forward="snapshot">PNG ↓</button><button data-forward="model-file">GLB ↓</button><button data-forward="to-viewer">In Viewer →</button><button data-forward="reset-look">Reset</button></div>
<div id="library"></div>
</section>
</div>
<div class="rail-foot"><div class="secondary"><button id="snapshot">PNG ↓</button><button id="model-file">GLB ↓</button><button id="to-viewer">In Viewer →</button></div>
<div class="actions"><button id="save-look">Save to wardrobe</button><button class="solid" id="share-look">Share look ↗</button></div></div>
</div>
<dialog id="save-panel">
<form><div class="pair"><h2></h2><button type="button" id="cancel-save" aria-label="Close">✕</button></div>
<label>Label<input id="look-title" maxlength="60" required></label>
<label>Save as<select id="save-kind"><option value="look">Complete look</option><option value="avatar">Avatar only</option><option value="garment">Garment only</option></select></label>
<p id="save-info"></p>
<button class="solid" id="confirm-save"></button>
<output role="status"></output>
<div id="link-box" hidden><label>Client link<input readonly></label><button type="button" id="copy-client">Copy link</button></div></form>
</dialog>${dialogs}${showcase}`
const stage = fitting($('.runway'))
let strain = false,
  pieces = false
const faceControls = enableFace({
  $,
  all,
  stage,
  get: () => state,
  pose(patch) {
    state = { ...state, ...patch }
    stage.express(state)
  },
  message,
})
const work = atelier({
  $,
  all,
  get: () => state,
  apply,
  download,
  message,
  stretch: (on) => {
    strain = on
    $('#stretch-key').hidden = !on
    redraw()
  },
  capMode: stage.capMode,
  mapping: (on) => {
    pieces = on
    redraw()
  },
})
const title = () =>
  state.draft ? 'Custom ' + blocks[state.garment].toLowerCase() : designs[state.garment][0]
const show = showcaseMode({
  $,
  all,
  stage,
  get: () => state,
  apply,
  title,
  tab,
  share: () => popup(true),
})
$('#present-look').onclick = () => {
  pinned = null
  show.open(
    faceControls.active()
      ? new URLSearchParams('face=1')
      : $('.runway').classList.contains('cap-view')
        ? new URLSearchParams('shot=4&layout=1')
        : undefined,
  )
}
let timeout
function message(text, sticky = false) {
  clearTimeout(timeout)
  $('#working').value = text
  $('#working').hidden = !text
  if (!sticky) timeout = setTimeout(() => ($('#working').hidden = true), 4500)
}
function failure(e) {
  message(e.code ? 'Cloud storage unavailable. Export a backup and try again.' : e.message)
}
function choice(selector, attr, value) {
  for (const b of all(selector)) b.setAttribute('aria-pressed', b.dataset[attr] === String(value))
}
function tab(key) {
  if (!Object.hasOwn(tabs, key)) return
  for (const el of all('[data-panel]')) el.hidden = el.dataset.panel !== key
  choice('.sty-tabs button', 'tab', key)
  $('.rail-content').scrollTop = 0
  work.placement()
  if (key !== 'avatar') faceControls.close()
  if (key !== 'pattern' && pieces) $('#map-pieces').click()
  if (key !== 'pattern' && strain) $('#strain').click()
  if (key === 'saved') refreshLibrary()
  if (key === 'pose')
    for (const b of all('[data-stance]')) {
      const img = b.querySelector('img')
      if (!img.src) img.src = photo(poses[b.dataset.stance], 1, 196, 200)
    }
}
function labels() {
  const s = state,
    personName = s.portrait ? 'Custom' : people[s.avatar][0]
  $('.caption h1').textContent = title()
  $('.caption small').textContent = ['FITTING ROOM', 'VILLA  /  DAY', 'VILLA  /  DUSK'][s.room]
  $('.salon').dataset.room = s.room
  $('#open-pattern').textContent = s.draft
    ? 'Edit pattern and measurements →'
    : 'Draft a pattern or import a tech pack →'
  work.render(pinned)
  faceControls.sync()
  $('#portrait-note').textContent = s.realism
    ? s.portrait
      ? 'Your portrait supplies the front of the face. The model supplies the hair and profile.'
      : 'Three studio views shape the face, hair and profile. Hair edits switch to Sculpt.'
    : 'Sculpt lets you style the hair and adjust the face.'
  $('.caption span').textContent =
    personName + ' · ' + textiles[s.fabric][0] + ' · ' + s.height + ' cm'
  $('#who').textContent = personName + ' / Change'
  for (const [attr, key] of [
    ['cut', 'garment'],
    ['room', 'room'],
    ['study', 'study'],
    ['hair', 'hair'],
    ['realism', 'realism'],
    ['fabric', 'fabric'],
    ['person', 'avatar'],
    ['dye', 'color'],
    ['angle', 'angle'],
    ['light', 'light'],
    ['stance', 'pose'],
  ])
    choice('[data-' + attr + ']', attr, s[key])
  for (const control of all('[data-field]')) {
    const k = control.dataset.field
    if (k === 'length') {
      control.min = skirt(s.garment) ? 33 : s.garment === 3 ? 30 : 12
      control.max = skirt(s.garment) ? 94 : s.garment === 3 ? 78 : 35
    }
    control.value = s[k]
    if (control.type === 'range') {
      const out = control.previousElementSibling
      out.value = s[k] + out.dataset.unit
      control.parentElement.hidden =
        (k === 'flare' && !skirt(s.garment)) ||
        Boolean(s.draft && ['length', 'sleeve', 'flare', 'ease'].includes(k))
    }
  }
  $('#print-settings').hidden = !s.print
  $('#hand-feel').textContent =
    textiles[s.fabric][1] + (s.print ? ' Your print replaces the base color.' : '')
  const { room, waist, description } = fitNotes(s)
  $('#fit-status').textContent = description
  $('#fit-note').textContent =
    (s.draft ? 'Draft waist ' : s.patternWaist ? 'DXF waist ' : 'Target waist ') +
    waist +
    ' cm · Body ' +
    s.waist +
    ' cm · ' +
    (room < 0 ? 'Short by ' + -room : room + ' cm room') +
    (room < 0 ? ' cm. Preview expands to cover the waist.' : '. Visual estimate only.')
  $('#compare-look').textContent = pinned ? 'End comparison' : 'Compare'
  $('.compare-labels').hidden = !pinned
}
async function redraw(reset = false) {
  const rev = ++version
  labels()
  try {
    const before = state
    await stage.update(state, pinned, reset, strain, pieces)
    if (rev === version && before !== state) stage.express(state)
    if (rev === version && $('#working').value.startsWith('Preparing')) message('')
  } catch (e) {
    failure(e)
    console.error(e)
  }
}
function apply(patch, reset = false) {
  state = validate({ ...state, ...patch })
  return redraw(reset)
}
for (const b of all('[data-study]')) b.onclick = () => apply({ study: +b.dataset.study })
for (const b of all('[data-room]')) b.onclick = () => apply({ room: +b.dataset.room })
for (const b of all('[data-hair]')) b.onclick = () => apply({ hair: +b.dataset.hair, realism: 0 })
for (const b of all('[data-realism]')) b.onclick = () => apply({ realism: +b.dataset.realism })
for (const b of all('[data-forward]')) b.onclick = () => $('#' + b.dataset.forward).click()
for (const b of all('[data-tab]')) b.onclick = () => tab(b.dataset.tab)
for (const b of all('[data-person]'))
  b.onclick = () =>
    apply(
      { ...person(+b.dataset.person), ...(faceControls.active() ? pick(state, faceKeys) : {}) },
      true,
    )
for (const b of all('[data-cut]'))
  b.onclick = () => {
    work.reset()
    apply(design(+b.dataset.cut))
  }
for (const b of all('[data-dye]')) b.onclick = () => apply({ color: b.dataset.dye, print: null })
for (const b of all('[data-light]')) b.onclick = () => apply({ light: +b.dataset.light })
for (const b of all('[data-fabric]')) b.onclick = () => apply({ fabric: +b.dataset.fabric })
for (const b of all('[data-stance]')) b.onclick = () => apply({ pose: +b.dataset.stance }, true)
for (const b of all('[data-angle]'))
  b.onclick = () => {
    faceControls.close()
    state = { ...state, angle: +b.dataset.angle }
    stage.view(state.angle)
    labels()
  }
let pending
for (const input of all('[data-field]')) {
  input.oninput = () => {
    const k = input.dataset.field
    state = { ...state, [k]: input.type === 'color' ? input.value : +input.value }
    if (k === 'hairColor') state.realism = 0
    if (k === 'grip') state.fingers = null
    if (k === 'color') state.print = null
    if (k === 'ease') state.patternWaist = 0
    labels()
    clearTimeout(pending)
    pending = setTimeout(() => redraw(['pose', 'height'].includes(k)), 55)
  }
}
$('#close-up').onclick = () => {
  if ($('.runway').classList.contains('cap-view')) $('#split-study').click()
  if (state.realism) {
    tab('avatar')
    faceControls.zoom()
  } else stage.view(0, true)
}
$('#rotate-look').onclick = (e) => {
  e.target.setAttribute('aria-pressed', (stage.controls.autoRotate = !stage.controls.autoRotate))
  stage.resize()
}
$('#compare-look').onclick = () => {
  faceControls.close()
  pinned = pinned ? null : structuredClone(state)
  message(pinned ? 'A is pinned. Change B to compare fits.' : '')
  redraw(true)
}
$('#reset-look').onclick = () => {
  pinned = null
  state = fresh()
  work.reset()
  if (stage.controls.autoRotate) $('#rotate-look').click()
  history.replaceState(null, '', '#stylist')
  tab('design')
  redraw(true)
}
$('#pressure').onclick = () => openTool(contour)
$('#to-drape').onclick = () => {
  window.dispatchEvent(new CustomEvent('drape-look', { detail: state }))
  location.hash = 'drape'
}
$('#add-design').onclick = () => {
  const panel = $('#import-design')
  panel.hidden = !panel.hidden
  if (!panel.hidden) panel.scrollIntoView({ block: 'nearest' })
}
$('#clear-print').onclick = () => apply({ print: null })
$('#default-face').onclick = () =>
  apply({ portrait: null, scan: null, face: state.avatar, skin: people[state.avatar][5] }, true)
$('#example-dxf').onclick = () =>
  save(
    'data:application/dxf;charset=utf-8,' + encodeURIComponent(dxf(620, 0.86)),
    'afterform-skirt.dxf',
  )
function download(file) {
  const url = URL.createObjectURL(file)
  save(url, file.name)
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
function jsonFile(data, name) {
  download(new File([JSON.stringify(data)], name + '.json', { type: 'application/json' }))
}
$('#snapshot').onclick = () => stage.png()
$('#model-file').onclick = async () => {
  try {
    download(await stage.glb())
  } catch (e) {
    failure(e)
  }
}
$('#head-file').onclick = async () => {
  try {
    download(await stage.glb(true))
  } catch (e) {
    failure(e)
  }
}
$('#expression-file').onclick = async () => {
  const face = state.scan || (await (await fetch(base + 'faces.json')).json())[state.face]
  jsonFile({ ...face, controls: pick(state, faceKeys) }, 'afterform-face')
}
$('#to-viewer').onclick = async () => {
  try {
    const file = await stage.glb()
    document.querySelector('#splats').fittingFile = file
    location.hash = 'splats'
  } catch (e) {
    failure(e)
  }
}
$('#backup').onclick = () => jsonFile({ afterform: 1, look: state }, 'afterform-look')

async function prepareImage(file, face) {
  const image = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const size = 640
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const k = size / Math.max(image.width, image.height)
  ctx.fillStyle = '#eeeae6'
  ctx.fillRect(0, 0, size, size)
  ctx.drawImage(
    image,
    (size - image.width * k) / 2,
    (size - image.height * k) / 2,
    image.width * k,
    image.height * k,
  )
  image.close()
  let src = canvas.toDataURL('image/webp', 0.86)
  if (src.length > 370000) src = canvas.toDataURL('image/jpeg', 0.68)
  if (!face) return { print: src }
  const { scanPortrait } = await import('./portrait.js')
  const scan = await scanPortrait(canvas)
  const [u, v] = scan.points[205]
  const rgb = ctx.getImageData(Math.floor(u * size), Math.floor(v * size), 1, 1).data
  const skin =
    '#' +
    [...rgb]
      .slice(0, 3)
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  return { portrait: src, scan, skin, realism: 1 }
}
for (const b of all('[data-file]')) {
  const field = $('#' + b.dataset.file)
  b.onclick = () => field.click()
  field.onchange = async () => {
    const file = field.files[0]
    if (!file) return
    field.value = ''
    const face = field.id === 'portrait-file'
    message(face ? 'Fitting face landmarks…' : 'Reading design…', true)
    try {
      if (file.size > 18 * 1024 * 1024) throw Error('Choose a file smaller than 18 MB.')
      let patch
      if (field.id === 'look-file') {
        const data = JSON.parse(await file.text())
        if (data?.afterform !== 1) throw Error('Select an exported Afterform JSON file.')
        patch = validate(data.look)
        work.reset()
        tab('design')
      } else if (field.id === 'pattern-file') patch = fromPattern(await file.text())
      else patch = await prepareImage(file, face)
      await apply(patch, true)
      if (face) stage.view(0, faceControls.active() ? 'portrait' : true)
      message('Preview ready. Save to keep it in your wardrobe.')
    } catch (e) {
      failure(e)
    }
  }
}
const closet = () => import('./wardrobe.js')
const dialog = $('#save-panel')
const status = $('#save-panel output')
const copyBox = $('#link-box input')
function popup(share) {
  $('#save-panel h2').textContent = share ? 'Share a client copy' : 'Save privately'
  $('#look-title').value = title() + ' · ' + (state.portrait ? 'Custom' : people[state.avatar][0])
  $('#save-kind').value = 'look'
  $('#save-kind').parentElement.hidden = share
  $('#save-info').textContent = share
    ? 'Anyone with the link can see and download this look, including its measurements, portrait and prints. Only share with permission. You can revoke the link in Wardrobe.'
    : 'Only this browser keeps your key. Download a backup in Wardrobe before clearing browser data. The label stays on this device.'
  $('#confirm-save').textContent = share ? 'Create client link' : 'Save privately'
  $('#confirm-save').hidden = false
  $('#link-box').hidden = true
  status.value = ''
  dialog.dataset.share = String(share)
  dialog.showModal()
}
$('#cancel-save').onclick = () => dialog.close()
$('#save-look').onclick = () => popup(false)
$('#share-look').onclick = () => popup(true)
$('#save-panel form').onsubmit = async (e) => {
  e.preventDefault()
  if ($('#confirm-save').disabled || $('#confirm-save').hidden) return
  const share = dialog.dataset.share === 'true'
  const kind = share ? 'link' : $('#save-kind').value
  const name = $('#look-title').value.trim()
  if (!name) {
    status.value = 'Enter a label.'
    return
  }
  $('#confirm-save').disabled = true
  status.value = 'Encrypting and saving…'
  try {
    const { storeLook, shareLink } = await closet()
    const payload =
      kind === 'avatar'
        ? pick(state, avatarKeys)
        : kind === 'garment'
          ? pick(state, garmentKeys)
          : state
    const entry = await storeLook(
      payload,
      name,
      kind,
      share && (show.snapshot() || (faceControls.active() && { shot: 6, layout: 2, turn: false })),
    )
    status.value = ''
    if (share) {
      $('#confirm-save').hidden = true
      $('#link-box').hidden = false
      copyBox.value = shareLink(entry)
      copyBox.select()
    } else {
      dialog.close()
      message('Saved privately to Wardrobe.')
    }
    refreshLibrary()
  } catch (e) {
    status.value = 'Save failed. Please retry or export a backup.'
    console.error(e)
  } finally {
    $('#confirm-save').disabled = false
  }
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    if (dialog.open) status.value = 'Link copied'
    else message('Link copied')
  } catch {
    if (!dialog.open) popup(true)
    $('#confirm-save').hidden = true
    $('#link-box').hidden = false
    copyBox.value = text
    copyBox.select()
    status.value = 'Copy the selected link.'
  }
}
$('#copy-client').onclick = () => copy(copyBox.value)
async function refreshLibrary() {
  const rev = ++libraryVersion
  const list = $('#library')
  const { saved, erase, openLook, shareLink } = await closet()
  if (rev !== libraryVersion) return
  const entries = saved()
  list.replaceChildren()
  if (!entries.length) list.textContent = 'Your saved pieces and shared links will appear here.'
  for (const entry of entries) {
    const row = document.createElement('div')
    row.className = 'closet-row'
    const link = entry.kind === 'link'
    row.innerHTML =
      '<b></b><small></small><div class="actions"><button>Try on</button>' +
      (link ? '<button>Copy link</button>' : '') +
      '<button></button></div>'
    row.querySelector('b').textContent = entry.name
    row.querySelector('small').textContent =
      (link ? 'Client link' : 'Private ' + entry.kind) +
      ' · ' +
      new Date(entry.date).toLocaleDateString()
    const btns = [...row.querySelectorAll('button')]
    btns[0].onclick = async () => {
      try {
        const next = await openLook(entry)
        work.reset()
        await apply(
          entry.kind === 'avatar'
            ? pick(next, avatarKeys)
            : entry.kind === 'garment'
              ? pick(next, garmentKeys)
              : next,
          true,
        )
        tab('design')
      } catch {
        message('Could not open this save. Check your connection.')
      }
    }
    if (link) btns[1].onclick = () => copy(shareLink(entry))
    const remove = btns.at(-1)
    remove.textContent = link ? 'Revoke' : 'Delete'
    remove.onclick = async () => {
      if (!remove.dataset.confirm) {
        remove.dataset.confirm = '1'
        remove.textContent = 'Confirm ' + (link ? 'revoke' : 'delete')
        setTimeout(() => {
          delete remove.dataset.confirm
          remove.textContent = link ? 'Revoke' : 'Delete'
        }, 5000)
        return
      }
      try {
        await erase(entry)
        refreshLibrary()
        message(link ? 'Link revoked' : 'Save deleted')
      } catch (e) {
        failure(e)
      }
    }
    list.append(row)
  }
}
let initialized = false,
  routeVersion = 0
export async function stylist() {
  const revision = ++routeVersion
  const query = new URLSearchParams(location.hash.split('?')[1] || '')
  const route = query.get('panel')
  if (!initialized || route || query.size) tab(route || 'design')
  if (query.has('look')) {
    message('Opening client copy…', true)
    try {
      const [id, key] = query.get('look').split('.')
      const { openLook } = await closet()
      const look = await openLook({ id, key })
      if (revision !== routeVersion || host.hidden) return
      state = look
      pinned = null
      message('Client copy · Edits stay in this browser unless saved.')
    } catch {
      message('Link unavailable or revoked. Showing the fitting room.')
      state = fresh()
      pinned = null
    }
  } else {
    const get = (key, limit) =>
      query.has(key) && /^\d+$/.test(query.get(key)) && Number(query.get(key)) < limit
        ? Number(query.get(key))
        : null
    if (query.has('grip')) state.fingers = null
    if (query.has('fingers'))
      state.fingers = validate({ fingers: query.get('fingers').split(',').map(Number) }).fingers
    const room = get('room', 3)
    if (room !== null) state.room = room
    const who = get('character', 4),
      face = get('portrait', 4),
      cut = get('outfit', 4) ?? get('garment', designs.length)
    if (route === 'avatar' && query.get('face') === '1') state.realism = 1
    if (who !== null) Object.assign(state, person(who))
    if (face !== null) Object.assign(state, { face, skin: people[face][5] })
    if (cut !== null) Object.assign(state, design(cut))
    const angle = get('view', views.length)
    if (angle !== null) state.angle = angle
    for (const k of ['pose', 'wind', 'folds', 'length', 'flare', 'ease', 'sleeve', 'grip']) {
      const n = get(k, ranges[k][1] + 1)
      if (n !== null && n >= ranges[k][0]) state[k] = n
    }
  }
  if (!query.has('look') && query.get('collection') === '01') {
    const sample = {
      ...fresh(),
      ...person(2),
      ...design(2),
      color: '#33465c',
      angle: 1,
      smile: 38,
      smileRight: 38,
      wind: 14,
    }
    state = validate({
      ...sample,
      ...patchFor(2, {
        ...draftFor(sample),
        chest: 104,
        waist: 82,
        hips: 112,
        shape: 2,
        neck: 1,
        front: 1,
        fall: 1,
        sleeve: 54,
        cuff: 21,
        drop: 12,
        length: 105,
        hem: 204,
      }),
    })
    work.reset()
    pinned = null
  }
  const portraitStudy = !query.has('look') && query.get('study') === 'portrait'
  if (portraitStudy) {
    state = validate({ ...fresh(), ...person(2), ...design(6), ...mood('Smile'), wind: 0 })
    work.reset()
    pinned = null
    tab('avatar')
  }
  const sleeveStudy = !query.has('look') && query.get('study') === 'sleeve'
  if (sleeveStudy) {
    const sample = {
      ...fresh(),
      ...person(2),
      ...design(6),
      angle: 1,
      wind: 0,
      color: '#426065',
      fabric: 2,
      room: 1,
      folds: 28,
    }
    state = validate({
      ...sample,
      ...patchFor(6, {
        ...draftFor(sample),
        shape: splitCap,
        placement: 1,
        spread: 6,
        opening: 8,
        sleeve: 23,
        cuff: 42,
        chest: 100,
        waist: 81,
        length: 58,
        hem: 110,
      }),
    })
    work.reset()
    pinned = null
    tab('pattern')
    work.focusSleeve()
  }
  if (query.has('look') || query.has('garment') || query.has('outfit')) work.reset()
  if (!query.has('look') && route === 'pattern' && Object.hasOwn(blocks, query.get('block')))
    work.start(+query.get('block'))
  if (!initialized || query.size) await redraw(true)
  else stage.resize()
  if (
    (portraitStudy || (route === 'avatar' && query.get('face') === '1')) &&
    query.get('present') !== '1' &&
    revision === routeVersion
  )
    faceControls.zoom()
  else if (query.get('face') === '1') stage.view(0, true)
  if (
    query.get('present') === '1' &&
    !host.hidden &&
    revision === routeVersion &&
    !$('#working').value.includes('revoked')
  )
    await show.open(query)
  initialized = true
}
