import './tools.js'
import { atlas } from './atlas.js'
import { drape } from './drape.js'
import { gallery } from './gallery.js'
import '@fontsource-variable/manrope'
import '@fontsource/ibm-plex-mono/400.css'
import './style.css'
import * as T from 'three'
import { createHands, duration, layers } from './hands.js'

const $ = (q) => document.querySelector(q)
const icon = (d) =>
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  d +
  '"/></svg>'
const params = new URLSearchParams(location.search)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
let t = Math.max(0, Number(params.get('t')) || 0) % duration,
  still = -1,
  playing = !reduced && !params.has('t')
let edit = null
let yaw = 0,
  tilt = 0,
  zoom = 1,
  active,
  dirty = true
const stage = $('#stage'),
  seek = $('#seek'),
  play = $('#play')
function route() {
  const name = location.hash.slice(1).split('?')[0]
  active = ['hands', 'poses', 'drape', 'atlas', 'splats', 'stylist'].includes(name)
    ? name
    : params.has('t') || params.has('clean')
      ? 'hands'
      : 'stylist'
  document.querySelectorAll('main').forEach((m) => (m.hidden = m.id !== active))
  document
    .querySelectorAll('nav a')
    .forEach((a) => a.classList.toggle('current', a.hash === '#' + active))
  document.body.classList.toggle('light', active !== 'hands')
  if (active === 'stylist')
    import('./stylist.js')
      .then(({ stylist }) => {
        if (active === 'stylist') stylist()
      })
      .catch((e) => {
        console.error(e)
        $('#stylist').textContent = 'Fitting room unavailable. ' + e.message
      })
  if (active === 'atlas') atlas()
  if (active === 'poses') gallery()
  if (active === 'drape') drape()
  if (active === 'splats')
    import('./viewer.js')
      .then(({ openStudy }) => {
        if (active === 'splats') openStudy()
      })
      .catch((e) => {
        console.error(e)
        document.querySelector('#splats').textContent = e.message
      })
  document.body.classList.toggle('clean', active === 'hands' && params.has('clean'))
  dirty = true
}
route()
window.addEventListener('hashchange', route)
const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true })
const canvas = renderer.domElement
stage.append(canvas)
const resize = () => {
  const w = stage.clientWidth,
    h = stage.clientHeight
  if (!w || !h) return
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, 2400 / w))
  renderer.setSize(w, h, false)
  dirty = true
}
new ResizeObserver(resize).observe(stage)
function setPlay(b) {
  playing = b
  if (b) {
    still = -1
    endEdit()
  }
  play.innerHTML = b ? icon('M8 5v14 M16 5v14') : icon('M6 4 20 12 6 20Z')
  play.setAttribute('aria-label', b ? 'Pause' : 'Play')
  dirty = true
}
function endEdit() {
  if (!edit) return
  edit = null
  $('#digits').hidden = true
  $('#edit-hand').textContent = 'Pose hand'
  $('#edit-hand').setAttribute('aria-expanded', false)
  yaw = tilt = 0
  zoom = 1
  dirty = true
}
$('#edit-hand').onclick = () => {
  if (edit) {
    endEdit()
    return
  }
  setPlay(false)
  still = 2
  edit = { curls: [0, 0, 0, 0, 0], mirror: false }
  yaw = tilt = 0
  zoom = 1
  $('#edit-hand').textContent = 'Done'
  $('#edit-hand').setAttribute('aria-expanded', true)
  const panel = $('#digits')
  panel.hidden = false
  panel.innerHTML =
    '<div class="pair"><button id="mirror">Mirror</button><button id="fist">Fist</button><button id="open">Open</button></div><button id="wear-hand">Apply grip to stylist →</button>' +
    ['Thumb', 'Index', 'Middle', 'Ring', 'Little']
      .map((name) => '<label>' + name + '<input type="range" min="0" max="100" value="0"></label>')
      .join('')
  const sliders = panel.querySelectorAll('input')
  sliders.forEach(
    (slider, i) =>
      (slider.oninput = () => {
        edit.curls[i] = slider.value / 100
        dirty = true
      }),
  )
  $('#mirror').onclick = () => {
    edit.mirror = !edit.mirror
    dirty = true
  }
  function setGrip(n) {
    for (const s of sliders) {
      s.value = n
      s.oninput()
    }
  }
  $('#fist').onclick = () => setGrip(100)
  $('#open').onclick = () => setGrip(0)
  $('#wear-hand').onclick = () =>
    (location.hash =
      'stylist?panel=pose&grip=' +
      Math.round(edit.curls.reduce((a, b) => a + b, 0) * 20) +
      '&fingers=' +
      edit.curls.map((n) => Math.round(n * 100)).join(','))
}
setPlay(playing)
play.onclick = () => setPlay(!playing)
seek.oninput = () => {
  endEdit()
  t = +seek.value
  still = -1
  setPlay(false)
}
$('#palette').innerHTML = layers
  .map((l, i) => '<button data-layer="' + i + '"><i></i>' + l + '</button>')
  .join('')
const buttons = [...document.querySelectorAll('[data-layer]')]
buttons.forEach(
  (b, i) =>
    (b.onclick = () => {
      setPlay(false)
      still = i
      t = i * 1.6
      dirty = true
    }),
)
let drag
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  drag = [e.clientX, e.clientY, yaw, tilt]
}
canvas.onpointermove = (e) => {
  if (!drag) return
  yaw = drag[2] + (e.clientX - drag[0]) * 0.008
  tilt = T.MathUtils.clamp(drag[3] + (e.clientY - drag[1]) * 0.008, -1.4, 1.4)
  dirty = true
}
canvas.onlostpointercapture = () => (drag = null)
canvas.onwheel = (e) => {
  e.preventDefault()
  zoom = T.MathUtils.clamp(zoom * Math.exp(-e.deltaY * 0.0015), 0.6, 2.8)
  dirty = true
}
$('#reset').onclick = () => {
  yaw = tilt = 0
  zoom = 1
  dirty = true
}
$('#clean').innerHTML = icon('M3 9V3H9 M15 3H21V9 M3 15V21H9 M15 21H21V15')
$('#clean').onclick = () => document.body.classList.toggle('clean')
document.addEventListener('keydown', (e) => {
  if (active !== 'hands' || document.querySelector('dialog[open]')) return
  if (e.code === 'Escape' && edit) {
    endEdit()
    return
  }
  if (e.code !== 'Escape' && e.target.matches('input,select,button')) return
  if (e.code === 'Space') {
    e.preventDefault()
    setPlay(!playing)
  }
  if (e.code === 'KeyF' || (e.code === 'Escape' && document.body.classList.contains('clean')))
    $('#clean').click()
})
canvas.ondblclick = () => $('#clean').click()
$('.save').innerHTML = icon('M4 16v4h16v-4 M12 3v12 M7 10l5 5 5-5')
$('.save').onclick = () => {
  const a = document.createElement('a')
  a.download = 'afterform-hands.png'
  a.href = canvas.toDataURL()
  a.click()
}
$('#tools').onclick = () => $('#toolbox').showModal()
$('#close').onclick = () => $('#toolbox').close()
$('#toolbox').onclick = (e) => {
  if (e.target === $('#toolbox')) $('#toolbox').close()
}
async function start() {
  const render = await createHands(renderer)
  $('#load').remove()
  function draw() {
    render(t, still, yaw, tilt, zoom, edit)
    $('#time').value = t.toFixed(2) + 's'
    seek.value = t
    seek.style.setProperty('--progress', (100 * t) / duration + '%')
    buttons.forEach((b, i) =>
      b.classList.toggle('chosen', i === (still >= 0 ? still : Math.floor((t + 0.85) / 1.6) % 6)),
    )
    dirty = false
  }
  if (params.has('t'))
    window.frameAt = (s) => {
      t = s
      draw()
    }
  let last
  function loop(now) {
    if (active === 'hands' && stage.clientWidth) {
      if (playing)
        t =
          (t +
            Math.max(0, Math.min(0.1, (now - (last ?? now)) / 1000)) * Number($('#speed').value)) %
          duration
      if (playing || dirty) draw()
    }
    last = now
    requestAnimationFrame(loop)
  }
  resize()
  loop(performance.now())
}
start().catch((e) => {
  $('#load').textContent = e.message
  console.error(e)
})
