import { portraitSplats } from './studio-splats.js'
import { drawingPass } from './inspect.js'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { dress, disposeLook, fittingAssets } from './tailoring.js'
import { save } from './save.js'

const v = (...x) => new T.Vector3(...x)
const angles = [0, 0.72, Math.PI / 2, 0.35, 0.35, Math.PI]
const slopes = [0.02, 0.06, 0.02, 0.64, -0.48, 0.02]

export function fitting(host) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.setPixelRatio(Math.min(1.8, devicePixelRatio))
  const canvas = renderer.domElement
  canvas.setAttribute(
    'aria-label',
    'Dressed avatar. Drag the background to orbit or pull the garment.',
  )
  host.prepend(canvas)
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 40)
  const paint = drawingPass(renderer, scene, cam)
  let study = 0
  const controls = new OrbitControls(cam, canvas)
  controls.minZoom = 0.45
  controls.maxZoom = 21
  controls.autoRotateSpeed = 2.55
  const key = new T.DirectionalLight(0xfff7ee, 1.86)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, {
    left: -1.4,
    right: 1.4,
    top: 1.4,
    bottom: -1.4,
    near: 0.2,
    far: 14,
  })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.002
  key.shadow.bias = -0.00014
  key.shadow.radius = 3
  key.shadow.intensity = 0.72
  key.target.position.y = 0.97
  scene.add(key.target)
  const rim = new T.DirectionalLight(0xfff5e5, 1.44)
  rim.position.set(-3, 4, -3)
  scene.add(new T.HemisphereLight(0xfafaff, 0xdacfc4, 1.43), key, rim)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader:
        'varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:
        'varying vec2 v; void main(){gl_FragColor=vec4(.105,.064,.042,.42*exp(-dot(v,v)*20.)+.3*exp(-dot(v,v)*66.));}',
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  const room = new Image()
  room.className = 'villa'
  room.alt = ''
  room.src = import.meta.env.BASE_URL + 'villa.webp'
  canvas.before(room)
  const assets = fittingAssets()
  const current = []
  let splats,
    showroom = false
  function detailLayer() {
    splats?.dispose()
    splats = null
    const head = current.at(-1)?.head
    if (showroom && head?.capture && !study) {
      head.updateWorldMatrix(true, false)
      splats = portraitSplats(head, key, rim)
      scene.add(splats.mesh)
    }
    host.dataset.render = splats ? 'gaussians' : head?.capture ? 'studio' : 'sculpt'
    if (!splats) delete host.dataset.splats
    dirty = true
  }
  let revision = 0,
    frame = new T.Box3(),
    drag,
    closed = true,
    dirty = true,
    last = 0,
    settings
  let capFocus = false,
    toile = false,
    focusSide = 0,
    focusNext = false
  const capButtons = Array.from(host.querySelectorAll('[data-pin]'))
  const neutral = new T.MeshStandardMaterial({
    color: '#e7e4dc',
    roughness: 0.92,
    side: T.DoubleSide,
  })
  const form = new T.MeshStandardMaterial({ color: '#b5afa7', roughness: 0.88, side: T.DoubleSide })
  const stitch = new T.MeshStandardMaterial({ color: '#8b4930', roughness: 0.82 })
  // The dress form is only visible while inspecting the toile. It
  // shares the garment's waist-relative coordinates and stays out of GLB.
  const stand = new T.Group()
  const metal = new T.MeshStandardMaterial({ color: '#b48f59', metalness: 0.53, roughness: 0.34 })
  const wood = new T.MeshStandardMaterial({ color: '#523b2a', roughness: 0.61 })
  function neck(top, bottom, y, h, mat) {
    const m = new T.Mesh(new T.CylinderGeometry(top, bottom, h, 64), mat)
    m.position.y = y
    m.castShadow = m.receiveShadow = true
    stand.add(m)
  }
  neck(0.047, 0.061, 0.399, 0.093, form)
  neck(0.049, 0.049, 0.446, 0.003, metal)
  neck(0.046, 0.049, 0.451, 0.008, wood)
  neck(0.014, 0.029, 0.459, 0.009, wood)
  neck(0.012, 0.013, 0.466, 0.011, metal)
  neck(0.022, 0.018, 0.474, 0.009, wood)
  neck(0.018, 0.022, 0.481, 0.005, wood)
  stand.matrixAutoUpdate = false
  stand.visible = false
  scene.add(stand)
  const inToile = () =>
    capFocus && toile && !showroom && current.length === 1 && !!current[0].pins && !study
  let portrait = null,
    frameFace = false
  const markers = Array.from(host.querySelectorAll('[data-muscle]'))
  const wire = new T.MeshBasicMaterial({
    wireframe: true,
    transparent: true,
    opacity: 0.38,
    color: 0x163133,
  })
  function portraitPins() {
    const head = current.at(-1)?.head
    const capture = head?.capture
    const show =
      portrait?.handles &&
      capture &&
      Math.cos(controls.getAzimuthalAngle()) > 0.55 &&
      !controls.autoRotate
    for (const b of markers) {
      b.hidden = !show
      if (!show) continue
      const { geometry, rows, cols } = capture
      const [a, y] = b.dataset.point.split(',').map(Number)
      const index =
        Math.round(((0.126 - y) / 0.306) * rows) * (cols + 1) +
        Math.round((0.5 + a / (2 * Math.PI)) * cols)
      const pos = head
        .localToWorld(v().fromBufferAttribute(geometry.attributes.position, index))
        .project(cam)
      b.style.left = (1 + pos.x) * 50 + '%'
      b.style.top = (1 - pos.y) * 50 + '%'
    }
  }
  function draw() {
    if (portrait) {
      const head = current.at(-1)?.head
      if (!portrait.wire || !head?.capture) return paint(0)
      const mesh = new T.Mesh(head.capture.geometry, wire)
      head.add(mesh)
      try {
        paint(0)
      } finally {
        head.remove(mesh)
      }
      return
    }
    if (!inToile()) return paint(study)
    // Keep these temporary construction materials out of GLB exports.
    const original = []
    current[0].root.traverse((o) => {
      if (!o.isMesh || o.material.vertexColors) return
      original.push([o, o.material])
      o.material =
        o.material.name === 'Construction seam'
          ? stitch
          : o.material.name === 'Skin' || o.name === 'Multiview portrait'
            ? form
            : neutral
    })
    const { head, root } = current[0]
    stand.matrix.copy(root.matrixWorld)
    stand.matrixWorldNeedsUpdate = true
    stand.visible = true
    head.visible = false
    try {
      paint(0)
    } finally {
      head.visible = true
      stand.visible = false
      for (const [mesh, mat] of original) mesh.material = mat
    }
  }
  function pins() {
    const m = current.at(-1)
    const anchor = m?.pins?.[0]
    const show =
      capFocus &&
      focusSide &&
      !controls.autoRotate &&
      !showroom &&
      anchor &&
      !host.classList.contains('pins-off') &&
      current.length === 1 &&
      Math.sin(controls.getAzimuthalAngle()) * anchor.side > -0.15
    for (const button of capButtons) {
      button.hidden = !show
      if (!show) continue
      const pos = m.root.localToWorld(anchor[button.dataset.pin].clone()).project(cam)
      button.style.left = (1 + pos.x) * 50 + '%'
      button.style.top = (1 - pos.y) * 50 + '%'
      button.dataset.direction = anchor.side
      button.setAttribute('aria-valuenow', settings.draft[button.dataset.pin])
    }
  }
  function capMode(focus, plain) {
    const changed = capFocus !== focus
    capFocus = focus
    host.classList.toggle('cap-view', focus)
    toile = plain
    if (focus && changed) focusNext = true
    if (!focus) {
      focusNext = false
      focusSide = 0
      if (changed && settings) view(settings.angle)
    }
    if (focusNext && current.at(-1)?.pins && current.length === 1) view(1, 'shoulder')
    dirty = true
  }
  const shoulderZoom = () =>
    Math.min(4.6, (2 * cam.right) / 0.575, (2 * cam.top) / (showroom ? 0.95 : 0.72))
  let previousWidth = 0
  const portraitZoom = () =>
    Math.min(12, (cam.right * 2) / 0.255, (cam.top * 2) / (showroom ? 0.345 : 0.305))
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setSize(w, h, false)
    const size = frame.getSize(v())
    const half = Math.max(1.08, size.y * 0.652, (size.x * 0.619 * h) / w, (size.z * 0.58 * h) / w)
    cam.top = half
    cam.bottom = -half
    cam.left = (-half * w) / h
    cam.right = -cam.left
    if (focusSide) cam.zoom = shoulderZoom()
    if (frameFace && host.clientWidth !== previousWidth) cam.zoom = portraitZoom()
    previousWidth = host.clientWidth
    cam.updateProjectionMatrix()
    dirty = true
  }
  new ResizeObserver(resize).observe(host)
  const view = (i, detail = false) => {
    frameFace = detail === 'portrait'
    if (frame.isEmpty()) return
    const center = frame.getCenter(v())
    center.y -= 0.005
    const target = current.at(-1)
    focusSide =
      (capFocus || detail === 'shoulder') &&
      target?.pins &&
      current.length === 1 &&
      (!detail || detail === 'shoulder')
        ? target.pins[0].side
        : 0
    if (focusSide) {
      center.copy(target.root.localToWorld(v(0.076 * focusSide, showroom ? 0.29 : 0.222, 0.016)))
      focusNext = false
    } else if (detail) {
      const look = current.at(-1)
      center.copy(look.head.getWorldPosition(v()))
      if (detail === 'garment') center.y -= 0.42
      if (frameFace) center.y -= showroom ? 0.027 : 0.017
    }
    controls.target.copy(center)
    cam.position
      .copy(center)
      .add(
        v(
          5 * sinAngle(i) * (focusSide || 1),
          5 * Math.sin(slopes[i]),
          5 * Math.cos(angles[i]) * Math.cos(slopes[i]),
        ),
      )
    cam.zoom = frameFace
      ? portraitZoom()
      : focusSide
        ? shoulderZoom()
        : detail === 'garment'
          ? 1.68
          : detail
            ? 3.65
            : 1
    cam.updateProjectionMatrix()
    controls.update()
    dirty = true
  }
  function sinAngle(i) {
    return Math.sin(angles[i]) * Math.cos(slopes[i])
  }
  async function update(s, other, reset, strain = false, pieces = false) {
    const id = ++revision
    const data = await assets
    if (id !== revision) return
    const models = await Promise.all(
      (other ? [other, s] : [s]).map((p) => dress(p, data, strain, pieces)),
    )
    if (id !== revision) {
      models.forEach((m) => disposeLook(m.root))
      return
    }
    for (const m of current) {
      scene.remove(m.floor)
      disposeLook(m.root)
    }
    current.splice(0, current.length, ...models)
    key.position.set(
      ...[
        [-3, 5, 4],
        [4, 2, 1],
        [0, 6, 1.5],
        [-2, 3, -4],
      ][s.light],
    )
    frame.makeEmpty()
    const gap = Math.max(0.84, ...models.map((m) => m.box.getSize(v()).x + 0.09))
    models.forEach((m, i) => {
      const size = m.box.getSize(v())
      const center = m.box.getCenter(v())
      const target = other ? gap * (i - 0.5) : 0
      m.root.position.x += target - center.x
      m.floor = shadow.clone()
      m.floor.position.set(target, 0, center.z)
      m.floor.scale.set(Math.max(1.28, size.x), Math.max(0.84, size.z), 1)
      scene.add(m.root, m.floor)
      frame.union(m.box.translate(v(target - center.x, 0, 0)))
    })
    settings = s
    study = strain || pieces ? 0 : s.study
    room.hidden = !s.room
    key.intensity = [1.75, 2.08, 1.46][s.room]
    key.color.set([0xfff7ee, 0xfff3dc, 0xffc998][s.room])
    rim.intensity = s.room === 2 ? 1.98 : 1.18
    rim.color.set(s.room === 2 ? 0xffbe88 : 0xfff5e5)
    detailLayer()
    resize()
    if (
      capFocus &&
      current.length === 1 &&
      models[0].pins &&
      (focusNext || reset || closed || focusSide !== models[0].pins[0].side)
    )
      view(1, 'shoulder')
    else if (portrait && (reset || closed)) view(0, 'portrait')
    else if (reset || closed) view(s.angle)
    closed = false
    dirty = true
  }
  const ray = new T.Raycaster()
  function cast(e) {
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) * 2) / r.width - 1,
        1 - ((e.clientY - r.top) * 2) / r.height,
      ),
      cam,
    )
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || !current.length || !e.isPrimary) return
      cast(e)
      const look = current.at(-1)
      const hit = ray.intersectObjects(look.moving, false)[0]
      if (!hit) return
      e.stopImmediatePropagation()
      canvas.setPointerCapture(e.pointerId)
      controls.enabled = false
      const plane = new T.Plane().setFromNormalAndCoplanarPoint(
        cam.getWorldDirection(v()),
        hit.point,
      )
      drag = { plane, at: look.root.worldToLocal(hit.point.clone()), shift: v(), root: look.root }
    },
    true,
  )
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return
    cast(e)
    const p = ray.ray.intersectPlane(drag.plane, v())
    if (p) drag.shift.copy(drag.root.worldToLocal(p)).sub(drag.at).clampLength(0, 0.28)
    dirty = true
  })
  canvas.addEventListener('lostpointercapture', () => {
    controls.enabled = true
    drag = null
    dirty = true
  })
  controls.addEventListener('change', () => (dirty = true))
  function loop(ms) {
    requestAnimationFrame(loop)
    if (!current.length || !host.clientWidth || document.hidden) return
    const dt = Math.min(0.06, (ms - last) / 1000)
    if (!dirty && !controls.autoRotate && (!settings.wind || dt < 0.032)) return
    last = ms
    controls.update(dt)
    for (const m of current) {
      m.step(ms / 1000, m === current.at(-1) ? drag : null)
      const elevation = controls.getPolarAngle()
      m.floor.rotation.order = 'YXZ'
      m.floor.rotation.y = controls.getAzimuthalAngle()
      m.floor.rotation.x = -Math.min(elevation, Math.PI * 0.5 - 0.14)
      m.floor.visible = elevation <= Math.PI * 0.51
    }
    if (splats) {
      const count = String(splats.update(cam, canvas))
      if (host.dataset.splats !== count) host.dataset.splats = count
    }
    room.hidden = !settings.room || inToile() || !!portrait?.color
    portraitPins()
    host.classList.toggle('toile', inToile())
    pins()
    draw()
    dirty = false
  }
  requestAnimationFrame(loop)
  return {
    portrait(next) {
      portrait = next
      scene.background = next?.color ? new T.Color(next.color) : null
      host.classList.toggle('portrait-mode', !!next)
      if (!next) portraitPins()
      dirty = true
    },
    zoomBy(factor) {
      cam.zoom = T.MathUtils.clamp(cam.zoom * factor, controls.minZoom, controls.maxZoom)
      cam.updateProjectionMatrix()
      dirty = true
    },
    showroom(active) {
      showroom = active
      detailLayer()
    },
    express(s) {
      current.at(-1)?.head.express(s)
      splats?.setPose()
      dirty = true
    },
    update,
    capMode,
    view,
    controls,
    resize,
    async png() {
      draw()
      const snap = document.createElement('canvas')
      snap.width = canvas.width
      snap.height = canvas.height
      const ctx = snap.getContext('2d')
      ctx.fillStyle = study ? '#faf7ef' : '#e8e5df'
      ctx.fillRect(0, 0, snap.width, snap.height)
      if (settings.room && !inToile() && !portrait?.color) {
        await room.decode()
        ctx.filter = getComputedStyle(room).filter
        const w = snap.width,
          h = snap.height
        const factor = Math.max(w / room.naturalWidth, h / room.naturalHeight)
        const rw = room.naturalWidth * factor,
          rh = room.naturalHeight * factor
        if (getComputedStyle(room).objectFit === 'fill') ctx.drawImage(room, 0, 0, w, h)
        else ctx.drawImage(room, (w - rw) * 0.5, (h - rh) * 0.72, rw, rh)
        ctx.filter = 'none'
      }
      ctx.drawImage(canvas, 0, 0)
      save(snap.toDataURL(), 'afterform-fitting.png')
    },
    async glb(headOnly = false) {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js')
      const m = current.at(-1)
      const copy = (headOnly ? m.head : m.root).clone()
      copy.position.x = 0
      const data = await new GLTFExporter().parseAsync(copy, { binary: true, maxTextureSize: 2048 })
      return new File([data], headOnly ? 'Portrait.glb' : 'Afterform look.glb', {
        type: 'model/gltf-binary',
      })
    },
  }
}
