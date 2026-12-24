import * as T from 'three'
import { contour, openTool } from './tools.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { rig, poses, ellipse, limb, lights, shape, release } from './figure.js'
import { save } from './save.js'
import { dxf, panels } from './pattern.js'

const host = document.querySelector('#drape')
const v = (...args) => new T.Vector3(...args)
const { sin, cos, PI, pow } = Math
const range = (label, id, min, max, value) =>
  `<label>${label}<output></output><input type="range" id="${id}" min="${min}" max="${max}" value="${value}"></label>`
host.innerHTML = `<div class="dress-stage"><div class="handles"></div><div class="camera choices">
<button data-view="0">Front</button><button data-view="45">¾</button><button data-view="-90">Left</button><button data-view="90">Right</button><button data-view="180">Back</button></div></div>
<aside><div class="pair"><h2>Drape study</h2><button id="restore">Reset</button></div>
<div class="choices clothes">${['Pleated', 'A-line', 'Trousers', 'Shirt', 'Coat', 'Puffer'].map((n) => '<button>' + n + '</button>').join('')}</div>
<label>Pose<select id="stance"><option value="0">Relaxed</option><option value="1">Hands on hips</option><option value="11">Holding</option><option value="5">Reach</option><option value="2">Wave</option><option value="3">Arms up</option><option value="175">High knee</option><option value="200">Kick</option><option value="226">Side kick</option><option value="106">Walking</option><option value="298">Balance</option><option value="318">Seated</option></select></label>
<div class="garment-options" hidden>
<label>Fit<select id="fit"><option value="0.9">Slim</option><option value="1" selected>Regular</option><option value="1.18">Loose</option></select></label>
<label id="sleeve-select">Sleeves<select id="sleeves"><option>Long</option><option>Short</option></select></label>
</div>
<div class="skirt-only">${range('Hem length', 'length', 330, 940, 620)}${range('Flare', 'flare', 15, 145, 86)}</div>
${range('Wind', 'wind', -100, 100, 15)}${range('Folds', 'folds', 0, 100, 65)}${range('Stiffness', 'stiffness', 0, 100, 35)}
<div class="choices"><button id="joints" aria-pressed="true">Joints</button><button id="drawing" aria-pressed="false">Line art</button><button id="notan" aria-pressed="false">Notan</button><button id="freeze" aria-pressed="false">Freeze</button></div>
<details id="lighting"><summary>Light and background</summary>
<label>Light preset<select id="preset"><option>Studio</option><option>Side</option><option>Front</option><option>Top</option><option>Under</option><option>Backlight</option></select></label>
${range('Azimuth', 'azimuth', -180, 180, -37)}${range('Elevation', 'elevation', -90, 90, 50)}
${range('Intensity', 'intensity', 0, 200, 100)}${range('Ambient', 'ambient', 0, 200, 100)}${range('Rim', 'rim', 0, 200, 100)}
<label>Background<select id="backdrop"><option value="eceef0">Studio</option><option value="ffffff">White</option><option value="a4a4a4">Gray</option><option value="202025">Dark</option></select></label>
<div class="choices"><button id="orbit" aria-pressed="false">Auto orbit</button><button id="relight">Reset light</button></div></details>
<p>Drag a blue point to pose the figure. Drag fabric to pull it, or the background to orbit.</p>
<details class="skirt-only"><summary>Skirt pattern</summary><svg id="panels" viewBox="0 0 220 120"></svg><button id="cut">Download DXF ↓</button></details>
<button class="solid" id="wear-drape">Try on avatar</button><button class="solid" id="save-drape">Save PNG ↓</button>
<button id="physics">NeDO · fabric pressure</button></aside>`
const $ = (q) => host.querySelector(q)
let renderer,
  scene,
  cam,
  control,
  model,
  activePose = poses[0],
  type = 'Pleated',
  chain,
  handles = [],
  hooks = []
let line = false,
  notan = false,
  lighting,
  fit = 1,
  stiffness = 0,
  show = true,
  paused = false,
  clock = 0,
  drag,
  skirt,
  wind = 0,
  fold = 0
const skirtType = () => type === 'Pleated' || type === 'A-line'
const top = () => type === 'Shirt' || type === 'Coat' || type === 'Puffer'
const stage = $('.dress-stage')
const matte = (color) => new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 0.92 })
const clothMat = matte(0xf4e8cf),
  form = matte(0xb4aba0),
  dark = matte(0x63402c),
  trim = matte(0xd4c29f)
const baseMat = matte(0xc9c2b5)
const fill = new T.MeshBasicMaterial({ color: 0xfffcf6, side: T.DoubleSide })
const twoTone = new T.ShaderMaterial({
  side: T.DoubleSide,
  uniforms: { key: { value: v() }, intensity: { value: 1 } },
  vertexShader:
    'varying vec3 n; void main(){ n=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform vec3 key; uniform float intensity; varying vec3 n;
    void main(){
      vec3 normal=normalize(n)*(gl_FrontFacing?1.:-1.);
      float value=dot(normal,(viewMatrix*vec4(key,0.)).xyz)*intensity;
      float tone=mix(.12,.98,step(.34,value));
      gl_FragColor=vec4(tone,tone,tone,1.);
    }`,
})
const edge = new T.ShaderMaterial({
  side: T.BackSide,
  vertexShader: `void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.xyz+=normalize(normalMatrix*normal)*.0021;gl_Position=projectionMatrix*p;}`,
  fragmentShader: 'void main(){gl_FragColor=vec4(.15,.15,.17,1.);}',
})

function surface(m, n, material, point) {
  const geo = new T.BufferGeometry(),
    pos = new T.BufferAttribute(new Float32Array(m * (n + 1) * 3), 3),
    index = []
  for (let j = 0; j < n; j++)
    for (let i = 0; i < m; i++) {
      const a = j * m + i,
        b = j * m + ((i + 1) % m)
      index.push(a, a + m, b, b, a + m, b + m)
    }
  geo.setIndex(index)
  geo.setAttribute('position', pos)
  const mesh = shape(model, geo, material)
  mesh.frustumCulled = false
  mesh.userData.fabric = true
  const update = () => {
    for (let j = 0; j <= n; j++)
      for (let i = 0; i < m; i++) {
        const p = point((i * 2 * PI) / m, j / n, i, j)
        if (drag?.mesh === mesh)
          p.addScaledVector(
            drag.shift,
            Math.exp(-p.distanceToSquared(drag.at) * 35) * Math.min(1, j / 4),
          )
        pos.setXYZ(j * m + i, p.x, p.y, p.z)
      }
    pos.needsUpdate = true
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
  }
  hooks.push(update)
  return mesh
}

const ab = v(),
  delta = v()
function pushOut(point, a, b, ra, rb) {
  ab.subVectors(b, a)
  delta.subVectors(point, a)
  const f = T.MathUtils.clamp(ab.dot(delta) / ab.lengthSq(), 0, 1)
  delta.addScaledVector(ab, -f)
  const radius = ra + (rb - ra) * f,
    distance = delta.length()
  if (distance < radius && distance > 0.00001) point.addScaledVector(delta, radius / distance - 1)
}
function makeSkirt() {
  const m = 100,
    n = 32,
    count = (n + 1) * m
  const length = +$('#length').value / 1000,
    flare = +$('#flare').value / 100
  const pleated = type === 'Pleated'
  const offsets = new Float32Array(count),
    speeds = new Float32Array(count)
  // A ring of damped springs per row transmits gusts along the hem.
  const advance = () => {
    for (let j = 1; j <= n; j++)
      for (let i = 0; i < m; i++) {
        const k = j * m + i,
          t = j / n
        const side = offsets[j * m + ((i + m - 1) % m)] + offsets[j * m + ((i + 1) % m)]
        const along = offsets[k - m] + offsets[j === n ? k : k + m]
        const gust =
          wind *
          (1 - 0.68 * stiffness) *
          t *
          t *
          (0.21 + 0.055 * sin(3 * clock - 5 * t + 0.19 * i) + 0.024 * cos(0.44 * i + clock * 4))
        const force = 0.075 * (gust - offsets[k]) + 0.16 * (side + along - 4 * offsets[k])
        speeds[k] = (speeds[k] + force) * 0.88
      }
    for (let k = m; k < count; k++) offsets[k] += speeds[k]
  }
  const rows = []
  const updateLegs = () => {
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        s = Math.max(0, t * length - 0.11)
      const [a, b] = chain.map(([h, k, f]) =>
        s < 0.428 ? h.clone().lerp(k, s / 0.428) : k.clone().lerp(f, (s - 0.428) / 0.423),
      )
      rows[j] = [a, b]
    }
  }
  updateLegs()
  const fabric = surface(m, n, clothMat, (a, t, i, j) => {
    const [l, r] = rows[j]
    const peak = pleated ? Math.asin(0.998 * sin(20 * a + 0.23 * t)) : 0.64 * sin(9 * a + 0.9 * t)
    const drape = fold * (0.008 + 0.018 * t) * peak * T.MathUtils.smoothstep(t, 0, 0.15)
    const radius = 0.158 + 0.043 * Math.min(t * 5, 1) + t * t * 0.146 * flare + drape
    const lean = offsets[j * m + i]
    const p = v(
      radius * sin(a) + lean,
      0.04 - t * length + Math.abs(lean) * 0.21,
      cos(a) * (radius * 0.84 - 0.04 * (1 - t)),
    )
    for (const [pt, s] of [
      [l, 1],
      [r, -1],
    ]) {
      const bias = sin(a) * s + 0.56 * cos(a) * Math.sign(pt.z)
      const weight = T.MathUtils.smoothstep(t, 0, 0.21) * T.MathUtils.smoothstep(bias, -0.8, 0.64)
      p.x += (pt.x - 0.094 * s) * weight
      const knee = chain[s > 0 ? 0 : 1][1]
      const lift = T.MathUtils.smoothstep(knee.y, -0.5, -0.04)
      const front = Math.max(0, cos(a))
      const over = lift * weight * front * T.MathUtils.smoothstep(t, 0, 0.31)
      p.y += over * (0.138 + 0.024 * sin(a * 20))
      p.z += pt.z * weight
      p.y += Math.max(0, pt.y + 0.07 + Math.max(0, t * length - 0.11)) * weight
    }
    // Project cloth penetrations back to the two tapered leg capsules.
    if (t > 0.09) {
      for (const [a, k, b] of chain) {
        pushOut(p, a, k, 0.106, 0.087)
        pushOut(p, k, b, 0.087, 0.063)
      }
    }
    return p
  })
  return { advance, updateLegs, fabric }
}

function sewSleeve(chain, side, pants = false) {
  const [a, b, c] = chain,
    puff = type === 'Puffer',
    rings = 54
  const short = !pants && $('#sleeves').value === 'Short'
  const path = new T.CatmullRomCurve3(
    short
      ? [a, a.clone().lerp(b, 0.38), a.clone().lerp(b, 0.76)]
      : [a, a.clone().lerp(b, 0.59), b, b.clone().lerp(c, 0.4), c],
  )
  if (short) {
    limb(model, form, a, b, [
      [0, 0.054],
      [1, 0.048],
    ])
    limb(model, form, b, c, [
      [0, 0.048],
      [0.3, 0.054],
      [1, 0.031],
    ])
    ellipse(model, form, b, 0.048, 0.048, 0.048)
  }
  const frames = path.computeFrenetFrames(rings, false)
  const centers = path.getSpacedPoints(rings)
  const bend = 1 - a.clone().sub(b).normalize().negate().dot(c.clone().sub(b).normalize())
  surface(48, rings, clothMat, (angle, t, i, j) => {
    const elbow = Math.exp(-Math.pow((t - 0.53) * 8, 2))
    const r = pants ? 0.103 - 0.032 * t : puff ? 0.102 - 0.019 * t : 0.081 - 0.024 * t
    const cuff = t > 0.914 && !puff && !pants
    const gather =
      fold *
      (0.001 + 0.009 * elbow * (0.42 + bend) + 0.006 * pow(t, 5)) *
      sin(t * 74 + 3.4 * sin(angle + t * 5) + 0.9 * cos(3 * angle))
    const radius =
      cuff && !short
        ? 0.052 * fit
        : r * fit + gather + (puff ? 0.021 * pow(Math.abs(sin(PI * t * 6)), 0.46) : 0)
    const p = centers[j]
      .clone()
      .addScaledVector(frames.normals[j], radius * sin(angle))
      .addScaledVector(frames.binormals[j], radius * cos(angle))
    p.x += wind * 0.014 * sin(3 * t + clock) * sin(t * PI)
    return p
  })
  if (!pants) {
    const shoulder = fit * (puff ? 0.107 : 0.084)
    ellipse(model, clothMat, a, shoulder, shoulder, shoulder)
  }
  const dir = c.clone().sub(b).normalize()
  ellipse(model, form, c.clone().addScaledVector(dir, 0.018), 0.04, 0.042, 0.041)
}
function upper() {
  const puffer = type === 'Puffer',
    coat = type === 'Coat'
  limb(
    model,
    form,
    v(0, 0.45, 0),
    v(0, 0.66, 0),
    [
      [0, 0.086],
      [1, 0.075],
    ],
    0.95,
  )
  ellipse(model, form, v(0, 0.66, 0), 0.075, 0.004, 0.072)
  const torso = (a, t) => {
    const r =
      0.088 +
      0.136 * Math.min(1, t * (coat ? 9 : 6)) -
      0.035 * sin(t * PI) +
      0.015 * t +
      (fit - 1) * 0.19 * Math.min(1, t * 4) +
      (coat ? 0.061 * t * t : 0)
    const wave =
      (puffer ? 0.024 * pow(Math.abs(sin(PI * 7 * t)), 0.45) : 0.008 * sin(9 * a + t * 5) * fold) +
      0.005 * fold * sin(38 * t + 4 * cos(a * 3 + t * 4))
    const raise = chain[sin(a) > 0 ? 0 : 1][1].y - 0.16
    return v(
      (r + wave) * sin(a) + t * t * wind * 0.061 * (1 + 0.3 * cos(clock * 3 + a)),
      0.572 -
        t * (coat ? 1.063 : 0.736) +
        0.058 * raise * Math.abs(sin(a)) * t +
        0.015 * t * t * sin(a * 3),
      (0.67 * r + wave) * cos(a),
    )
  }
  surface(80, 72, clothMat, torso)
  limb(
    model,
    trim,
    v(0, 0.558, 0),
    v(0, 0.611, 0),
    [
      [0, 0.102],
      [1, 0.093],
    ],
    1,
  )
  chain.forEach((ch, i) => sewSleeve(ch, i))
  if (!puffer) {
    for (const a of coat ? [-0.2, 0.2] : [0]) {
      for (let i = 0; i < (coat ? 5 : 7); i++) {
        const t = 0.17 + i * (coat ? 0.14 : 0.117),
          radius = coat ? 0.013 : 0.008
        const button = ellipse(model, coat ? dark : trim, torso(a, t), radius, radius, 0.006)
        hooks.push(() => button.position.copy(torso(a, t)).add(v(0, 0, 0.003)))
      }
    }
  }
}
function rebuild() {
  if (model) {
    model.traverse((o) => o.geometry?.dispose())
    scene.remove(model)
  }
  hooks = []
  model = new T.Group()
  scene.add(model)
  skirt = null
  if (top()) upper()
  else {
    limb(
      model,
      form,
      v(0, -0.12, 0),
      v(0, 0.22, 0),
      [
        [0, 0.136],
        [0.36, 0.154],
        [0.72, 0.135],
        [1, 0.14],
      ],
      0.72,
    )
    ellipse(model, form, v(0, 0.219, 0), 0.14, 0.009, 0.101)
    const floor = Math.min(-0.99, ...chain.map((c) => c[2].y - 0.099))
    shape(model, new T.CylinderGeometry(0.491, 0.495, 0.025, 80), baseMat, v(0, floor - 0.014, 0))
    chain.forEach(([a, b, c], i) => {
      if (type === 'Trousers') sewSleeve([a, b, c], i, true)
      else {
        // Omit the part of the mannequin covered by the opaque fabric.
        const hidden = T.MathUtils.clamp((+$('#length').value / 1000 - 0.18) / 0.428, 0, 1)
        if (hidden < 1)
          limb(
            model,
            form,
            a.clone().lerp(b, hidden),
            b,
            [
              [0, 0.066],
              [0.4, 0.06],
              [1, 0.05],
            ],
            1.08,
          )
        limb(
          model,
          form,
          b,
          c,
          [
            [0, 0.05],
            [0.34, 0.063],
            [0.73, 0.042],
            [1, 0.034],
          ],
          1.09,
        )
        ellipse(model, form, b, 0.051, 0.053, 0.056)
      }
      ellipse(model, form, c.clone().add(v(0, -0.05, 0.055)), 0.05, 0.047, 0.12)
      ellipse(model, form, c, 0.04, 0.067, 0.053)
    })
    if (skirtType()) skirt = makeSkirt()
    else
      limb(
        model,
        clothMat,
        v(0, -0.12, 0),
        v(0, 0.063, 0),
        [
          [0, 0.178],
          [0.42, 0.19],
          [1, 0.161],
        ],
        0.76,
      )
    limb(
      model,
      skirtType() ? trim : dark,
      v(0, 0.008, 0),
      v(0, 0.057, 0),
      [
        [0, 0.17],
        [1, 0.162],
      ],
      0.76,
    )
    if (!skirtType()) shape(model, new T.BoxGeometry(0.065, 0.052, 0.014), trim, v(0, 0.033, 0.128))
  }
  if (notan) for (const mesh of model.children) mesh.material = twoTone
  if (line)
    for (const mesh of [...model.children]) {
      if (!mesh.isMesh) continue
      mesh.material = fill
      mesh.add(new T.Mesh(mesh.geometry, edge))
    }
  hooks.forEach((f) => f())
}
function pose(reset = true) {
  chain = rig(activePose)[top() ? 'arms' : 'legs']
  $('.handles').replaceChildren()
  handles = []
  chain.forEach((ch, i) =>
    [1, 2].forEach((j) => {
      const b = document.createElement('button')
      b.className = 'pin'
      b.setAttribute(
        'aria-label',
        (i ? 'Right ' : 'Left ') + (top() ? ['', 'elbow', 'wrist'] : ['', 'knee', 'ankle'])[j],
      )
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId)
        drag = { ch, j, at: ch[j].clone(), start: e.clientX }
        control.enabled = false
      }
      $('.handles').append(b)
      handles.push({ b, p: ch[j] })
    }),
  )
  rebuild()
  if (reset) {
    resize()
    control.target.set(0, top() ? (type === 'Coat' ? 0.095 : 0.25) : -0.405, 0)
    cam.zoom = top() && type !== 'Coat' && activePose.id === 0 ? 1.22 : 1
    view(24)
  }
}
function view(deg) {
  const a = (deg * PI) / 180
  cam.position.copy(control.target).add(v(sin(a) * 3, 0.47, cos(a) * 3))
  cam.updateProjectionMatrix()
  control.update()
}
function pointer(e) {
  const rect = stage.getBoundingClientRect()
  const ray = new T.Raycaster()
  ray.setFromCamera(
    new T.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    ),
    cam,
  )
  return ray
}
function update() {
  wind = +$('#wind').value / 100
  stiffness = +$('#stiffness').value / 100
  fold = (+$('#folds').value / 100) * (1.28 - 0.8 * stiffness)
  fit = +$('#fit').value
  $('.garment-options').hidden = skirtType()
  $('#sleeve-select').hidden = !top()
  for (const input of host.querySelectorAll('input:not(#lighting input)'))
    input.previousElementSibling.value = input.value + (input.id === 'length' ? ' mm' : '%')
  for (const b of host.querySelectorAll('.clothes button'))
    b.setAttribute('aria-pressed', b.textContent === type)
  for (const el of host.querySelectorAll('.skirt-only')) el.hidden = !skirtType()
  const patterns = panels(+$('#length').value, +$('#flare').value / 100)
  $('#panels').setAttribute(
    'viewBox',
    '-20 -20 ' + (patterns[1][2][0] + 40) + ' ' + (+$('#length').value + 40),
  )
  $('#panels').innerHTML = patterns
    .map(
      (p) =>
        '<polygon fill="#e8dfcc" stroke="#7f7259" stroke-width="5" points="' +
        p.map(([x, y]) => x + ',' + (+$('#length').value - y)).join(' ') +
        '"/>',
    )
    .join('')
  if (model) rebuild()
}
function resize() {
  const w = stage.clientWidth,
    h = stage.clientHeight
  if (!w || !h) return
  const reach =
    chain && top() ? Math.max(0.42, ...chain.flat().map((p) => Math.abs(p.x) + 0.13)) : 0.67
  const size = Math.max(0.8, (reach * h) / w)
  renderer.setSize(w, h, false)
  cam.top = size
  cam.bottom = -size
  cam.right = (size * w) / h
  cam.left = -cam.right
  cam.updateProjectionMatrix()
}
export function drape() {
  if (renderer) {
    resize()
    return
  }
  renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  const canvas = renderer.domElement
  stage.append(canvas)
  scene = new T.Scene()
  lighting = lights(scene)
  updateLight()
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20)
  control = new OrbitControls(cam, canvas)
  control.enablePan = false
  control.minZoom = 0.42
  control.maxZoom = 3
  new ResizeObserver(resize).observe(stage)
  resize()
  update()
  pose()
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      const hit = pointer(e)
        .intersectObjects(model.children, false)
        .find((h) => h.object.userData.fabric)
      if (!hit) return
      e.stopImmediatePropagation()
      canvas.setPointerCapture(e.pointerId)
      drag = { mesh: hit.object, at: hit.point, shift: v() }
      control.enabled = false
    },
    true,
  )
  stage.onpointermove = (e) => {
    if (!drag) return
    const { ch, j, at } = drag
    const plane = new T.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(v()), at)
    const point = pointer(e).ray.intersectPlane(plane, v())
    if (!point) return
    if (ch) {
      const len = ch[j - 1].distanceTo(ch[j]),
        old = ch[j].clone()
      const dir = point.sub(ch[j - 1])
      if (dir.length() < 0.01) return
      ch[j].copy(ch[j - 1]).add(dir.setLength(len))
      if (j === 1) ch[2].add(ch[1].clone().sub(old))
      rebuild()
    } else drag.shift.copy(point).sub(at).clampLength(0, 0.36)
  }
  stage.onlostpointercapture = () => {
    drag = null
    control.enabled = true
  }
  function tick() {
    requestAnimationFrame(tick)
    if (host.hidden) return
    if (!paused) {
      clock += 1 / 60
      skirt?.advance()
    }
    hooks.forEach((f) => f())
    if (control.autoRotate && control.enabled) control.update()
    renderer.setClearColor(line ? 0xfffcf6 : parseInt($('#backdrop').value, 16))
    renderer.render(scene, cam)
    for (const { b, p } of handles) {
      const q = p.clone().project(cam)
      b.hidden = !show
      b.style.left = (q.x + 1) * 50 + '%'
      b.style.top = (1 - q.y) * 50 + '%'
    }
  }
  tick()
}
$('.clothes').onclick = (e) => {
  if (e.target.matches('button')) {
    type = e.target.textContent
    pose()
    update()
  }
}
$('#stance').onchange = (e) => {
  activePose = poses[+e.target.value]
  pose()
}
function updateLight() {
  const az = (+$('#azimuth').value * PI) / 180,
    el = (+$('#elevation').value * PI) / 180
  const { key, fill, rim } = lighting
  key.position.set(sin(az) * cos(el), sin(el), cos(az) * cos(el)).multiplyScalar(7.8)
  key.intensity = +$('#intensity').value * 0.0205
  rim.intensity = +$('#rim').value * 0.0137
  fill.intensity = +$('#ambient').value * 0.0172
  twoTone.uniforms.key.value.copy(key.position).normalize()
  twoTone.uniforms.intensity.value = key.intensity / 2.05
  for (const input of host.querySelectorAll('#lighting input'))
    input.previousElementSibling.value =
      input.value + (['azimuth', 'elevation'].includes(input.id) ? '°' : '%')
}
$('#preset').onchange = () => {
  const [az, el] = [
    [-37, 50],
    [85, 16],
    [0, 8],
    [0, 89],
    [0, -65],
    [160, 28],
  ][$('#preset').selectedIndex]
  $('#azimuth').value = az
  $('#elevation').value = el
  updateLight()
}
$('#relight').onclick = () => {
  for (const input of host.querySelectorAll('#lighting input')) input.value = input.defaultValue
  $('#preset').selectedIndex = 0
  updateLight()
}
for (const input of host.querySelectorAll('input'))
  input.oninput = input.closest('#lighting') ? updateLight : update
$('#fit').onchange = $('#sleeves').onchange = update
for (const b of host.querySelectorAll('[data-view]')) b.onclick = () => view(+b.dataset.view)
for (const [q, fn] of [
  ['#joints', () => (show = !show)],
  [
    '#drawing',
    () => {
      notan = false
      $('#notan').setAttribute('aria-pressed', false)
      line = !line
      rebuild()
      return line
    },
  ],
  [
    '#notan',
    () => {
      line = false
      $('#drawing').setAttribute('aria-pressed', false)
      notan = !notan
      rebuild()
      return notan
    },
  ],
  ['#orbit', () => (control.autoRotate = !control.autoRotate)],
  ['#freeze', () => (paused = !paused)],
]) {
  $(q).onclick = () => $(q).setAttribute('aria-pressed', fn())
}
$('#restore').onclick = () => {
  for (const i of host.querySelectorAll('input')) i.value = i.defaultValue
  $('#stance').value = '0'
  $('#fit').value = '1'
  $('#sleeves').selectedIndex = $('#backdrop').selectedIndex = 0
  $('#relight').click()
  notan = line = paused = control.autoRotate = false
  show = true
  for (const id of ['joints', 'notan', 'drawing', 'freeze', 'orbit'])
    $('#' + id).setAttribute('aria-pressed', id === 'joints')
  activePose = poses[0]
  update()
  pose()
}
$('#physics').onclick = () => openTool(contour)
$('#wear-drape').onclick = () => {
  const patch = {
    pose: activePose.id,
    garment: { Pleated: 4, 'A-line': 2, Shirt: 6, Coat: 3, Puffer: 5, Trousers: 1 }[type],
    wind: Math.abs(+$('#wind').value),
    folds: +$('#folds').value,
    flare: +$('#flare').value,
    sleeve: $('#sleeves').value === 'Short' ? 43 : 100,
  }
  if (skirtType()) patch.length = Math.round(+$('#length').value / 10)
  else patch.ease = fit === 1 ? 7 : fit < 1 ? 2 : 16
  location.hash = 'stylist?' + new URLSearchParams(patch)
}
$('#save-drape').onclick = () => save(renderer.domElement.toDataURL(), type + '.png')
$('#cut').onclick = () =>
  save(
    'data:application/dxf;charset=utf-8,' +
      encodeURIComponent(dxf(+$('#length').value, +$('#flare').value / 100)),
    'skirt.dxf',
  )
window.addEventListener('try-pose', (e) => {
  activePose = e.detail
  const select = $('#stance')
  select.querySelector('[data-sent]')?.remove()
  const item = new Option(activePose.gesture + ' · ' + activePose.stance, activePose.id, true, true)
  item.dataset.sent = 'true'
  select.add(item)
  item.selected = true
  if (activePose.category === 'Standing') type = 'Shirt'
  if (renderer) {
    pose()
    update()
  }
})
window.addEventListener('drape-look', ({ detail: s }) => {
  type = ['Shirt', 'Trousers', 'A-line', 'Coat', 'Pleated', 'Puffer', 'Shirt'][s.garment]
  activePose = poses[s.pose]
  const select = $('#stance')
  select.querySelector('[data-sent]')?.remove()
  const item = new Option(activePose.gesture + ' · ' + activePose.stance, s.pose, true, true)
  item.dataset.sent = 'true'
  select.add(item)
  item.selected = true
  $('#wind').value = s.wind
  $('#length').value = s.length * 10
  $('#flare').value = s.flare
  $('#folds').value = s.folds
  $('#fit').value = s.ease < 4 ? '0.9' : s.ease > 10 ? '1.18' : '1'
  $('#sleeves').selectedIndex = s.sleeve < 70 ? 1 : 0
  if (renderer) {
    pose()
    update()
  }
})
