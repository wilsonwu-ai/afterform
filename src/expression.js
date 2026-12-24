const presets = {
  Rest: [0, 0, 0, 0, 0],
  Smile: [85, 6, 12, 0, 0],
  Surprise: [0, 89, 90, 0, 0],
  Wink: [58, 0, 20, 100, 0],
  Frown: [-70, 0, -50, 0, 0],
}
const props = {
  smile: 'Smile',
  mouth: 'Jaw open',
  brow: 'Brows',
  wink: 'Left lid',
  blink: 'Right lid',
}
const patch = (values) => Object.fromEntries(Object.keys(props).map((k, i) => [k, values[i]]))
export const expressions = `<div class="row-title"><h3>Expression</h3><button id="face-zoom">Close-up ↗</button></div>
<div class="choices face-presets">${Object.keys(presets)
  .map((k) => '<button data-mood="' + k + '">' + k + '</button>')
  .join('')}</div>
<details id="features"><summary>Fine adjustments</summary><div class="sliders">${Object.entries(
  props,
)
  .map(
    ([k, v]) =>
      '<label class="slider">' +
      v +
      '<input type="range" min="' +
      (['smile', 'brow'].includes(k) ? -100 : 0) +
      '" max="100" data-expression="' +
      k +
      '"></label>',
  )
  .join('')}</div></details>
<div class="actions"><button id="camera-face">Start camera</button><button id="freeze-face" hidden>Keep expression</button></div>
<p id="camera-note">Optional face tracking runs on this device. No video is saved or shared.</p>`

export function enableFace({ $, all, stage, get, apply, message }) {
  let session = 0,
    video,
    live,
    timer
  const button = $('#camera-face'),
    freeze = $('#freeze-face'),
    note = $('#camera-note'),
    info = note.textContent
  function sync() {
    for (const input of all('[data-expression]')) input.value = get()[input.dataset.expression]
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
  const zoom = () => stage.view(0, true)
  $('#face-zoom').onclick = zoom
  for (const b of all('[data-mood]'))
    b.onclick = () => {
      stop()
      apply(patch(presets[b.dataset.mood])).then(zoom)
    }
  for (const input of all('[data-expression]'))
    input.oninput = () => {
      stop()
      apply({ [input.dataset.expression]: +input.value })
    }
  freeze.onclick = () => {
    const pose = live
    stop()
    if (pose) apply(pose)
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
          const v = (l, r) => Math.round(50 * ((b[l] || 0) + (b[r] || 0)))
          live = patch([
            v('mouthSmileLeft', 'mouthSmileRight') - v('mouthFrownLeft', 'mouthFrownRight'),
            Math.round(b.jawOpen * 100),
            Math.round(b.browInnerUp * 100) - v('browDownLeft', 'browDownRight'),
            Math.round(b.eyeBlinkLeft * 100),
            Math.round(b.eyeBlinkRight * 100),
          ])
          stage.express(live)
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
  window.addEventListener('hashchange', stop)
  window.addEventListener('pagehide', stop)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  return { sync, stop }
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
        x(i) + Math.sign(x(i)) * smile * s.smile * 0.000043,
        y(i) +
          smile * s.smile * 0.000084 -
          jaw * s.mouth * 0.000115 +
          brow * s.brow * 0.000065 -
          lid * (left ? s.blink : s.wink) * 0.011,
        rest[i * 3 + 2],
      )
    })
    attr.needsUpdate = true
    geometry.computeVertexNormals()
  }
}
