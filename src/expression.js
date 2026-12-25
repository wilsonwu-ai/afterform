import { channels, faceKeys, faceRanges, paired, mood, moods, neutral } from './performance.js'
import { people, pick } from './look.js'
import './expression.css'

const points = [
  ['browRight', -0.45, 0.018, 'Right brow'],
  ['brow', 0.45, 0.018, 'Left brow'],
  ['blink', -0.43, 0, 'Right blink'],
  ['wink', 0.43, 0, 'Left blink'],
  ['smileRight', -0.41, -0.063, 'Right smile'],
  ['smile', 0.41, -0.063, 'Left smile'],
  ['mouth', 0, -0.092, 'Jaw opening'],
]
export const handles = points
  .map(
    ([key, a, y, label]) =>
      `<button hidden data-muscle="${key}" data-point="${a},${y}" title="${label} · Drag vertically" role="slider" aria-label="${label}" aria-valuemin="${faceRanges[key][0]}" aria-valuemax="100"></button>`,
  )
  .join('')
export const portraitTools = `<div class="portrait-tools">
<button id="portrait-home">Recenter</button><button id="portrait-wire" aria-pressed="false">Mesh</button><button id="portrait-handles" aria-pressed="false">Handles</button>
<button id="portrait-minus" aria-label="Zoom out">−</button><button id="portrait-plus" aria-label="Zoom in">+</button></div>`
function buttons(labels, key) {
  return labels.map((label) => `<button data-${key}="${label}">${label}</button>`).join('')
}
export const expressions = `
<div id="portrait-editor">
<div class="row-title"><h3>Expression</h3><button id="face-zoom">Portrait studio ↗</button></div>
<div class="samples mood-grid">${Object.keys(moods)
  .map(
    (name, i) =>
      `<button data-mood="${name}"><i style="background-position:${((i % 4) * 100) / 3}% ${Math.floor(i / 4) * 50}%"></i><span>${name}</span></button>`,
  )
  .join('')}</div>
<div class="expression-history"><div class="choices">${buttons(Object.keys(channels), 'channel')}</div><div><button id="face-undo" title="Undo" aria-label="Undo expression">↶</button><button id="face-redo" title="Redo" aria-label="Redo expression">↷</button><button id="face-reset">Reset</button></div></div>
<div class="choices face-sides">${buttons(['Left', 'Both', 'Right'], 'side')}</div>
${Object.entries(channels)
  .map(
    ([channel, group]) =>
      `<div class="sliders" data-group="${channel}">${Object.entries(group)
        .map(
          ([key, label]) =>
            `<label class="slider">${label}<output></output><input type="range" aria-label="${label}" data-expression="${key}" min="${faceRanges[key][0]}" max="${faceRanges[key][1]}"></label>`,
        )
        .join('')}</div>`,
  )
  .join('')}
<p id="expression-note"></p>
<div class="actions"><button id="camera-face">Start camera</button><button id="freeze-face" hidden>Keep expression</button></div>
<p id="camera-note">Optional tracking runs here. No video is saved or shared.</p></div>`
export const backdrops = `<div class="portrait-background" aria-label="Portrait background">${['#b3afaa', '#515154', '#171718', ''].map((color, i) => `<button title="${['Stone', 'Charcoal', 'Ink', 'Room'][i]}" aria-label="${['Stone', 'Charcoal', 'Ink', 'Room'][i]} background" data-backdrop="${color}" style="--bg:${color || 'linear-gradient(115deg,#ede1bd 48%,#929372 48%)'}"></button>`).join('')}</div>`

export function enableFace({ $, all, stage, get, pose, message }) {
  let session = 0,
    video,
    live,
    timer,
    active = false,
    channel = 'Face',
    side = 'Both',
    actor,
    photo
  const options = { color: '#b3afaa', handles: false, wire: false }
  const past = [],
    future = []
  const button = $('#camera-face'),
    freeze = $('#freeze-face'),
    note = $('#camera-note'),
    info = note.textContent
  const read = () => pick(get(), faceKeys)
  const toggle = (k, v) =>
    all('[data-' + k + ']').forEach((b) => b.setAttribute('aria-pressed', b.dataset[k] === v))
  const studioKeys = Object.keys(channels.Face).flatMap((k) => (paired[k] ? [k, paired[k]] : [k]))
  function sync() {
    const s = get()
    if (actor !== s.face || photo !== s.portrait) {
      past.length = future.length = 0
      actor = s.face
      photo = s.portrait
      $('.mood-grid').style.setProperty(
        '--previews',
        'url("' +
          import.meta.env.BASE_URL +
          'studio/' +
          people[actor][0].toLowerCase() +
          '-moods.webp")',
      )
      if (video) stop()
    }
    if (!s.realism || (s.portrait && channel === 'Gaze')) channel = 'Face'
    if (!s.realism && active) return close()
    const custom = !!s.portrait
    $('.mood-grid').classList.toggle('plain', custom || !s.realism)
    $('#expression-note').textContent = !s.realism
      ? 'Sculpt supports smile, jaw, brows and lids. Switch to Studio portrait for the full controls.'
      : custom
        ? 'Your photo moves with the mesh. Teeth, eyelid textures and gaze use studio models only.'
        : channel === 'Face'
          ? 'Left and right follow the model. Jaw and pucker affect both sides.'
          : channel === 'Head'
            ? 'Turn the head independently of the camera.'
            : 'Move the eyes independently of the head.'
    toggle('side', side)
    toggle('channel', channel)
    toggle('backdrop', options.color)
    $('.face-sides').hidden = channel !== 'Face'
    for (const g of all('[data-group]')) g.hidden = g.dataset.group !== channel
    for (const b of all('[data-channel]'))
      b.disabled =
        (b.dataset.channel === 'Gaze' && (custom || !s.realism)) ||
        (b.dataset.channel === 'Head' && !s.realism)
    for (const b of all('[data-mood]')) {
      const value = mood(b.dataset.mood)
      b.setAttribute(
        'aria-pressed',
        studioKeys.every((k) => value[k] === s[k]),
      )
    }
    for (const b of all('[data-muscle]')) b.setAttribute('aria-valuenow', s[b.dataset.muscle])
    for (const el of all('[data-expression]')) {
      const k = el.dataset.expression,
        partner = paired[k]
      const split = partner && side === 'Both' && s[k] !== s[partner]
      const value = partner && side === 'Right' ? s[partner] : s[k]
      el.value = split ? Math.round((s[k] + s[partner]) / 2) : value
      el.previousElementSibling.value =
        (split ? s[k] + ' / ' + s[partner] : value) + (channel === 'Head' ? '°' : '%')
      el.disabled = !s.realism && !['smile', 'mouth', 'brow', 'wink'].includes(k)
    }
    $('#face-undo').disabled = !past.length
    $('#face-redo').disabled = !future.length
    $('#face-zoom').disabled = !s.realism
    $('#face-zoom').textContent = active ? 'Full outfit ↙' : 'Portrait studio ↗'
  }
  function zoom() {
    if (active) return
    if (!get().realism) {
      stage.view(0, true)
      return
    }
    if (stage.controls.autoRotate) $('#rotate-look').click()
    active = true
    stage.portrait(options)
    stage.view(0, 'portrait')
    $('[data-angle="0"]').textContent = 'Outfit'
    $('.rail-content').scrollTop = 0
    sync()
  }
  function close() {
    stop()
    if (!active) return
    active = false
    stage.portrait(null)
    $('[data-angle="0"]').textContent = 'Front'
    stage.view(get().angle)
    sync()
  }
  function checkpoint() {
    const before = read()
    if (!past.length || faceKeys.some((k) => past.at(-1)[k] !== before[k])) past.push(before)
    if (past.length > 50) past.shift()
    future.length = 0
  }
  function edit(patch, record = true) {
    if (video) stop()
    if (record) checkpoint()
    if (record || active) zoom()
    pose(patch)
    sync()
  }
  function travel(from, to) {
    if (!from.length) return
    to.push(read())
    edit(from.pop(), false)
  }
  $('#face-undo').onclick = () => travel(past, future)
  $('#face-redo').onclick = () => travel(future, past)
  $('#face-reset').onclick = () => edit(neutral)
  $('#face-zoom').onclick = () => (active ? close() : zoom())
  $('#portrait-home').onclick = () => stage.view(0, 'portrait')
  $('#portrait-minus').onclick = () => stage.zoomBy(1 / 1.22)
  $('#portrait-plus').onclick = () => stage.zoomBy(1.22)
  for (const key of ['handles', 'wire']) {
    const b = $('#portrait-' + key)
    b.onclick = () => {
      options[key] = !options[key]
      b.setAttribute('aria-pressed', options[key])
      stage.portrait(options)
    }
  }
  for (const b of all('[data-backdrop]'))
    b.onclick = () => {
      options.color = b.dataset.backdrop
      stage.portrait(options)
      sync()
    }
  for (const b of all('[data-channel]'))
    b.onclick = () => {
      channel = b.dataset.channel
      zoom()
      sync()
    }
  for (const b of all('[data-side]'))
    b.onclick = () => {
      side = b.dataset.side
      sync()
    }
  for (const b of all('[data-mood]'))
    b.onclick = () => {
      const patch = pick(mood(b.dataset.mood), studioKeys)
      if (channel === 'Face' && side !== 'Both')
        for (const [l, r] of Object.entries(paired)) delete patch[side === 'Left' ? r : l]
      edit(patch)
    }
  for (const el of all('[data-expression]')) {
    let changing = false
    el.oninput = () => {
      const k = el.dataset.expression,
        value = +el.value
      const data = {}
      if (!paired[k] || side !== 'Right') data[k] = value
      if (paired[k] && side !== 'Left') data[paired[k]] = value
      edit(data, !changing)
      changing = true
    }
    el.onchange = el.onblur = () => {
      changing = false
    }
  }
  for (const b of all('[data-muscle]')) {
    const key = b.dataset.muscle
    const clamp = (n) => Math.max(faceRanges[key][0], Math.min(100, Math.round(n)))
    let drag
    b.onpointerdown = (e) => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      drag = { y: e.clientY, value: get()[key] }
      checkpoint()
    }
    b.onpointermove = (e) => {
      if (!drag) return
      const sign = ['blink', 'wink', 'mouth'].includes(key) ? -1 : 1
      edit({ [key]: clamp(drag.value + sign * (drag.y - e.clientY) * 1.7) }, false)
    }
    b.onlostpointercapture = () => {
      drag = null
    }
    b.onkeydown = (e) => {
      if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
      e.preventDefault()
      edit({ [key]: clamp(get()[key] + (e.key === 'ArrowUp' ? 5 : -5)) })
    }
  }

  function stop() {
    session++
    clearTimeout(timer)
    video?.srcObject?.getTracks().forEach((t) => t.stop())
    video = null
    if (live) stage.express(get())
    live = null
    button.textContent = 'Start camera'
    freeze.hidden = true
    note.textContent = info
  }
  freeze.onclick = () => {
    const pose = live
    stop()
    if (pose) edit(pose)
  }
  button.onclick = async () => {
    if (video) return stop()
    const id = ++session
    const cam = (video = document.createElement('video'))
    cam.playsInline = true
    cam.muted = true
    button.textContent = 'Stop camera'
    note.textContent = 'Waiting for camera access…'
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: 480, height: 360, facingMode: 'user' },
      })
      if (id !== session) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      cam.srcObject = stream
      await cam.play()
      const { scanPortrait } = await import('./portrait.js')
      if (id !== session) return
      zoom()
      async function tick() {
        if (id !== session) return
        try {
          const { expressions: b } = await scanPortrait(cam)
          if (id !== session) return
          const v = (l, r) => Math.round((strength(l) + strength(r)) / 2)
          const strength = (k) => Math.round(Math.max(0, Math.min(1, b[k] || 0)) * 100)
          const side = (key) => strength('mouthSmile' + key) - strength('mouthFrown' + key)
          live = {
            smile: side('Left'),
            smileRight: side('Right'),
            mouth: strength('jawOpen'),
            brow: strength('browInnerUp') - strength('browDownLeft'),
            browRight: strength('browInnerUp') - strength('browDownRight'),
            wink: strength('eyeBlinkLeft'),
            blink: strength('eyeBlinkRight'),
            pucker: strength('mouthPucker'),
            squint: strength('eyeSquintLeft'),
            squintRight: strength('eyeSquintRight'),
            wrinkle: strength('noseSneerLeft'),
            wrinkleRight: strength('noseSneerRight'),
            gazeX: v('eyeLookOutLeft', 'eyeLookInRight') - v('eyeLookOutRight', 'eyeLookInLeft'),
            gazeY: v('eyeLookUpLeft', 'eyeLookUpRight') - v('eyeLookDownLeft', 'eyeLookDownRight'),
          }
          stage.express({ ...get(), ...live })
          freeze.hidden = false
          note.textContent =
            'Live on this device. Keep expression to use these settings in the look.'
        } catch (err) {
          if (id !== session) return
          if (!/face found|closer portrait/.test(err.message)) {
            stop()
            message('Face tracking unavailable. Use manual controls.')
            return
          }
          note.textContent = 'Move closer and face the camera.'
        }
        timer = setTimeout(tick, 72)
      }
      tick()
    } catch {
      if (id === session) {
        stop()
        message('Camera unavailable. You can use the expression sliders.')
      }
    }
  }
  window.addEventListener('hashchange', close)
  window.addEventListener('pagehide', stop)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  return { sync, stop, zoom, close, active: () => active }
}
// Move the fitted portrait mesh in its own landmark frame, keeping the UVs attached.
export function expressionRig(geometry) {
  const attr = geometry.attributes.position,
    rest = attr.array.slice()
  const x = (i) => rest[i * 3],
    y = (i) => rest[i * 3 + 1]
  const lip = (y(13) + y(14)) / 2
  const weights = Array.from({ length: attr.count }, (_, i) => {
    const dx = x(i),
      dy = y(i)
    const eye = dx < 0 ? 33 : 263
    const eyelid = eye === 33 ? 159 : 386
    const ey = (y(eyelid) + y(eye === 33 ? 145 : 374)) / 2,
      ex = x(eyelid)
    const weight = (a, b) => Math.exp(-a * a - b * b)
    return [
      weight((Math.abs(dx) - Math.abs(x(61))) / 0.019, (dy - lip) / 0.021),
      weight(dx / 0.046, (dy - lip + 0.024) / 0.038) *
        Math.min(1, Math.max(0, (lip - dy + 0.001) * 225)),
      weight((dx - ex) / 0.025, (dy - ey - 0.019) / 0.009),
      (dy - ey) * weight((dx - ex) / 0.021, (dy - ey) / 0.01),
      dx < 0,
    ]
  })
  return (s) => {
    weights.forEach(([smile, jaw, brow, lid, left], i) => {
      attr.setXYZ(
        i,
        x(i) + Math.sign(x(i)) * smile * (left ? s.smileRight : s.smile) * 0.000043,
        y(i) +
          smile * (left ? s.smileRight : s.smile) * 0.000084 -
          jaw * s.mouth * 0.000115 +
          brow * (left ? s.browRight : s.brow) * 0.000065 -
          lid * (left ? s.blink : s.wink) * 0.011,
        rest[i * 3 + 2],
      )
    })
    attr.needsUpdate = true
    geometry.computeVertexNormals()
  }
}
