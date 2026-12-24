import { draftFor, blockFor, limits, round } from './spec.js'
// Seed editable landmarks from a contrasting flat lay, then use the length as scale.
export async function trace(dialog, file, s, change) {
  if (file.size > 12 * 1024 * 1024) throw Error('Choose a flat lay smaller than 12 MB.')
  const img = await createImageBitmap(file)
  dialog.innerHTML = `<div class="pair"><h2>Trace a flat lay</h2><button>Cancel</button></div>
    <p>Use a front view on a plain background. Drag the blue endpoints to the garment edges and set the true length. Avoid sleeves when marking chest. Widths are doubled.</p>
    <canvas width="600" height="460" aria-label="Adjust measurement guides on photo"></canvas>
    <form><div class="pack-options"><label>Block<select><option value="6">Shirt</option><option value="2">Dress</option><option value="4">Skirt</option></select></label>
    <label>Known length (cm)<input type="number" required step=".1"></label></div>
    <p role="status"></p><button class="solid">Create rough draft</button></form>`
  const $ = (q) => dialog.querySelector(q)
  $('button').onclick = () => dialog.close()
  const canvas = $('canvas'),
    ctx = canvas.getContext('2d', { willReadFrequently: true })
  const size = Math.min(560 / img.width, 420 / img.height),
    w = img.width * size,
    h = img.height * size
  const left = (600 - w) / 2,
    top = (460 - h) / 2
  const paint = () => {
    ctx.fillStyle = '#e8e5de'
    ctx.fillRect(0, 0, 600, 460)
    ctx.drawImage(img, left, top, w, h)
  }
  paint()
  const pixels = ctx.getImageData(0, 0, 600, 460).data
  const pixel = (x, y) => 4 * (600 * Math.round(y) + Math.round(x))
  const bg = pixel(left + 2, top + 2)
  const rows = []
  for (let y = Math.ceil(top) + 1; y < top + h - 1; y++) {
    const edge = []
    for (let x = Math.ceil(left) + 1; x < left + w - 1; x++) {
      const p = pixel(x, y)
      if (
        Math.abs(pixels[p] - pixels[bg]) +
          Math.abs(pixels[p + 1] - pixels[bg + 1]) +
          Math.abs(pixels[p + 2] - pixels[bg + 2]) >
        105
      )
        edge.push(x)
    }
    if (edge.length > w * 0.08) rows.push([edge[0], edge.at(-1), y])
  }
  const select = $('select'),
    input = $('input')
  select.value = blockFor(s)
  let pts, g, held, spec
  function init() {
    g = +select.value
    ;[input.min, input.max] = limits(g, 'length')
    input.value = draftFor(s, g).length
    const row = (t) =>
      rows.length > h * 0.2
        ? rows[Math.floor((rows.length - 1) * t)]
        : [left + w * 0.16, left + w * 0.84, top + h * (0.06 + 0.88 * t)]
    pts = {
      top: row(0),
      ...(g !== 4 ? { chest: row(0.31) } : {}),
      waist: row(g === 4 ? 0.035 : g === 2 ? 0.39 : 0.61),
      hem: row(0.985),
    }
    update()
  }
  function update() {
    paint()
    const span = pts.hem[2] - pts.top[2]
    const summary = []
    spec = draftFor(s, g)
    for (const [k, [a, b, y]] of Object.entries(pts)) {
      ctx.strokeStyle = '#164ed4'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(a, y)
      ctx.lineTo(b, y)
      ctx.stroke()
      for (const x of [a, b]) {
        ctx.beginPath()
        ctx.arc(x, y, 7, 0, Math.PI * 2)
        ctx.fillStyle = '#215df5'
        ctx.fill()
        ctx.strokeStyle = '#fff'
        ctx.stroke()
      }
      ctx.fillStyle = '#142d55'
      ctx.fillRect((a + b) / 2 - 29, y - 12, 58, 24)
      ctx.fillStyle = 'white'
      ctx.font = '15px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(k, (a + b) / 2, y + 5)
      if (k === 'top') continue
      const n = round(((b - a) * 2 * Number(input.value)) / Math.max(1, span))
      const [min, max] = limits(g, k),
        ok = n >= min && n <= max
      if (ok) spec[k] = n
      summary.push(k + ' ' + n + ' cm' + (ok ? '' : ' (outside range, using ' + spec[k] + ' cm)'))
    }
    spec.length = +input.value
    $('p[role]').textContent =
      summary.join(' · ') + '. Other values use block defaults. Check all values in Pattern.'
    $('form button').disabled = span < 20 || pts.waist[2] < pts.top[2] || pts.waist[2] > pts.hem[2]
  }
  const xy = (e) => {
    const r = canvas.getBoundingClientRect(),
      scale = Math.min(r.width / 600, r.height / 460)
    return [
      (e.clientX - r.left - r.width / 2) / scale + 300,
      (e.clientY - r.top - r.height / 2) / scale + 230,
    ]
  }
  canvas.onpointerdown = (e) => {
    const [x, y] = xy(e)
    held = Object.values(pts)
      .flatMap((row) => [0, 1].map((i) => ({ row, i, dist: Math.hypot(x - row[i], y - row[2]) })))
      .sort((a, b) => a.dist - b.dist)[0]
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onlostpointercapture = () => (held = null)
  canvas.onpointermove = (e) => {
    if (!held) return
    const [x, y] = xy(e),
      { row, i } = held
    row[i] = Math.max(i ? row[0] + 8 : 6, Math.min(i ? 594 : row[1] - 8, x))
    row[2] = Math.max(10, Math.min(450, y))
    update()
  }
  input.oninput = update
  select.onchange = init
  $('form').onsubmit = (e) => {
    e.preventDefault()
    const [a, b, y] = pts.waist,
      p = pixel((a + b) / 2, y)
    const color =
      '#' + [...pixels.slice(p, p + 3)].map((x) => x.toString(16).padStart(2, '0')).join('')
    change(g, spec, 'Photo draft', color)
    dialog.close()
  }
  dialog.onclose = () => {
    img.close()
    dialog.replaceChildren()
  }
  init()
  dialog.showModal()
}
