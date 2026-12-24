import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark'
import { mannequin, poses, release, lights } from './figure.js'
import { relief } from './relief.js'
import { save } from './save.js'

const host = document.querySelector('#splats')
host.innerHTML = `<div class="comparison"><div id="before" hidden><img alt="Source for the photo relief"><small>01 / Source</small></div>
<div class="viewer"><small id="after" hidden></small></div></div><aside><h2>Model viewer</h2>
<label class="solid" for="model">Open local file ↑</label>
<input id="model" type="file" accept=".ply,.spz,.splat,.ksplat,.glb,.png,.jpg,.jpeg,.webp" hidden>
<p>Open a splat, GLB or portrait. For a photo relief, use a cutout or plain background. The back mirrors the front. Files stay on this device.</p>
<button class="solid" id="return-fit">Dress an avatar</button><button id="mina">Try Mina · photo to splats</button>
<output id="filename"></output>
<div id="compare-options" hidden><div class="choices"><button id="compare" aria-pressed="true">Compare</button><button id="shadow" aria-pressed="true">Shadow</button></div>
<details><summary>Photo relief settings</summary><label>Detail<select id="quality"><option value="480">Preview · 480 px</option><option value="800" selected>Standard · 800 px</option><option value="1600">Fine · 1600 px</option></select></label>
<label>Thickness<input type="range" id="thickness" min="15" max="165" value="100"></label>
<label>Background tolerance<input type="range" id="tolerance" min="1" max="110" value="31"></label>
<button id="refit">Rebuild relief</button></details></div><button id="export-splat" hidden>Save relief .splat ↓</button><div class="choices"><button id="spin" aria-pressed="true">Turntable</button><button id="home">Recenter</button><button id="flip">Flip Y</button><button id="reveal">Replay</button><button id="fly">Fly</button></div>
<p id="usage">Drag to orbit, right-drag to pan and scroll to zoom.</p>
<label>Sample studies</label><div id="studies" class="choices"><button>Balance</button><button>Reach</button><button>Lunge</button></div>
<button class="solid" id="save-view">Save PNG ↓</button></aside>`
const $ = (q) => host.querySelector(q)
const stage = $('.viewer')
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(35, 1, 0.001, 2000)
const group = new T.Group(),
  pivot = new T.Group()
scene.add(group)
group.add(pivot)
lights(scene)
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8))
renderer.setClearColor(0x16161b)
const spark = new SparkRenderer({ renderer })
scene.add(spark)
const shadow = new T.Mesh(
  new T.PlaneGeometry(1, 1),
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader:
      'varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:
      'varying vec2 v; void main(){gl_FragColor=vec4(.15,.12,.09,.44*exp(-dot(v,v)*21.));}',
  }),
)
shadow.rotation.x = -Math.PI / 2
shadow.visible = false
scene.add(shadow)
let original,
  comparing = true,
  shaded = true
const canvas = renderer.domElement
stage.append(canvas)
const controls = new OrbitControls(cam, canvas)
controls.autoRotateSpeed = 2.5
let model,
  token = 0,
  fly = false,
  spin = !matchMedia('(prefers-reduced-motion: reduce)').matches,
  epoch = 0
const keys = new Set()
const resize = () => {
  const w = stage.clientWidth,
    h = stage.clientHeight
  if (!w || !h) return
  if (original && !fly) {
    const ratio = Math.min(1, cam.aspect / 0.65) / Math.min(1, w / h / 0.65)
    cam.position.sub(controls.target).multiplyScalar(ratio).add(controls.target)
  }
  cam.aspect = w / h
  cam.updateProjectionMatrix()
  renderer.setSize(w, h, false)
}
new ResizeObserver(resize).observe(stage)
function demo(i) {
  const body = mannequin(poses[[9, 147, 260][i]], false)
  body.updateMatrixWorld()
  const point = new T.Vector3(),
    normal = new T.Vector3(),
    quat = new T.Quaternion(),
    axis = new T.Vector3(0, 0, 1)
  const light = new T.Vector3(-0.6, 0.8, 0.7).normalize(),
    scale = new T.Vector3(0.007, 0.007, 0.002)
  return new SplatMesh({
    constructSplats(splats) {
      for (const mesh of body.children) {
        const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
        const sampler = new MeshSurfaceSampler(new T.Mesh(geo)).build()
        const area = sampler.distribution.at(-1)
        const hue = new T.Color([0xffae81, 0x9cdeed, 0xddcbf6][i])
        for (let n = 0; n < Math.ceil(area * 32000); n++) {
          sampler.sample(point, normal)
          quat.setFromUnitVectors(axis, normal)
          splats.pushSplat(
            point,
            scale,
            quat,
            0.94,
            hue.clone().multiplyScalar(0.43 + 0.54 * Math.max(0, normal.dot(light))),
          )
        }
        geo.dispose()
      }
      release(body)
    },
  })
}
function displayComparison() {
  $('#before').hidden = !(original && comparing)
  $('#after').hidden = !original
  $('#compare-options').hidden = !original
  shadow.visible = !!original && shaded
  renderer.setClearColor(original ? 0xe4ded8 : 0x16161b)
  resize()
}
$('#compare').onclick = () => {
  $('#compare').setAttribute('aria-pressed', (comparing = !comparing))
  displayComparison()
  reset()
}
$('#shadow').onclick = () => {
  $('#shadow').setAttribute('aria-pressed', (shaded = !shaded))
  displayComparison()
}
$('#refit').onclick = () => load(original, original.name)
function reset() {
  if (fly) flight(false)
  controls.target.set(0, 0, 0)
  cam.position.set(
    0,
    original ? 0.16 : 0.03,
    original ? 3.35 / Math.min(1, cam.aspect / 0.65) : 3.7 / Math.min(1, cam.aspect),
  )
  controls.update()
}
function flight(value) {
  fly = value
  controls.enabled = !fly
  $('#fly').setAttribute('aria-pressed', fly)
  $('#usage').textContent = fly
    ? 'Drag to look. Move with W A S D, rise with E, descend with Q. Esc exits.'
    : 'Drag to orbit, right-drag to pan and scroll to zoom.'
  cam.rotation.order = 'YXZ'
  keys.clear()
}
async function load(source, label) {
  const request = ++token
  $('#filename').textContent = 'Loading…'
  try {
    let obj, bounds, converted, photo
    if (source === 'mina') {
      const response = await fetch(import.meta.env.BASE_URL + 'mina.webp')
      if (!response.ok) throw Error('Sample could not be loaded.')
      source = new File([await response.blob()], 'Mina.webp', { type: 'image/webp' })
    }
    if (source instanceof File && /\.(png|jpe?g|webp)$/i.test(source.name)) {
      photo = source
      converted = await relief(source, {
        resolution: +$('#quality').value,
        thickness: +$('#thickness').value / 100,
        tolerance: +$('#tolerance').value,
      })
      if (request !== token) return
      source = converted
      label += ' · silhouette relief'
    }
    if (source instanceof File && /\.glb$/i.test(source.name)) {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
      const manager = new T.LoadingManager()
      manager.setURLModifier((url) => {
        if (!/^(data|blob):/.test(url)) throw Error('Only embedded GLB resources are allowed')
        return url
      })
      const gltf = await new GLTFLoader(manager).parseAsync(await source.arrayBuffer(), '')
      obj = gltf.scene
      bounds = new T.Box3().setFromObject(obj)
    } else {
      obj =
        typeof source === 'number'
          ? demo(source)
          : new SplatMesh({
              fileBytes: new Uint8Array(await source.arrayBuffer()),
              fileName: source.name,
            })
      await obj.initialized
      bounds = obj.getBoundingBox(true)
    }
    if (request !== token) {
      obj.dispose?.()
      return
    }
    const size = bounds.getSize(new T.Vector3())
    if (!Number.isFinite(size.length()) || !size.length()) throw Error('No geometry found')
    if (model) {
      pivot.remove(model)
      if (model.dispose) model.dispose()
      else release(model)
    }
    const preview = $('#before img')
    if (preview.src) URL.revokeObjectURL(preview.src)
    original = photo
    if (original) {
      preview.src = URL.createObjectURL(original)
      $('#after').textContent = '02 / ' + (converted.size / 32).toLocaleString('en-US') + ' splats'
      const s = 1.8 / Math.max(...size)
      shadow.position.y = (-size.y * s) / 2 - 0.012
      shadow.scale.set(size.x * s * 1.7, 0.74, 1)
    } else preview.removeAttribute('src')
    displayComparison()
    $('#export-splat').hidden = !converted
    $('#export-splat').onclick = () => {
      const url = URL.createObjectURL(converted)
      save(url, 'afterform.splat')
      setTimeout(() => URL.revokeObjectURL(url), 1500)
    }
    model = obj
    spark.visible = obj instanceof SplatMesh
    model.position.sub(bounds.getCenter(new T.Vector3()))
    pivot.add(model)
    pivot.scale.setScalar(1.8 / Math.max(...size))
    group.rotation.x = 0
    epoch = performance.now()
    reset()
    $('#filename').textContent = label
  } catch (e) {
    if (request === token) $('#filename').textContent = 'Could not open file. ' + e.message
  }
}
$('#model').onchange = (e) => {
  const f = e.target.files[0]
  if (f) load(f, f.name)
  e.target.value = ''
}
$('#home').onclick = reset
$('#flip').onclick = () => (group.rotation.x += Math.PI)
$('#reveal').onclick = () => (epoch = performance.now())
$('#fly').onclick = () => flight(!fly)
$('#spin').setAttribute('aria-pressed', spin)
$('#spin').onclick = () => $('#spin').setAttribute('aria-pressed', (spin = !spin))
$('#save-view').onclick = () => save(canvas.toDataURL(), 'afterform-view.png')
$('#studies')
  .querySelectorAll('button')
  .forEach((b, i) => (b.onclick = () => load(i, b.textContent)))
window.addEventListener('keydown', (e) => {
  if (!fly || host.hidden) return
  if (e.code === 'Escape') flight(false)
  else keys.add(e.code)
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => keys.clear())
canvas.onpointermove = (e) => {
  if (!fly || !e.buttons) return
  cam.rotation.y -= e.movementX * 0.004
  cam.rotation.x = T.MathUtils.clamp(cam.rotation.x - e.movementY * 0.004, -1.54, 1.54)
}
let last = performance.now()
function tick(now) {
  requestAnimationFrame(tick)
  if (host.hidden) {
    keys.clear()
    return
  }
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  const delta = (a, b) => (Number(keys.has('Key' + a)) - Number(keys.has('Key' + b))) * dt * 1.75
  if (fly) {
    cam.translateX(delta('D', 'A'))
    cam.translateY(delta('E', 'Q'))
    cam.translateZ(delta('S', 'W'))
  } else {
    controls.autoRotate = spin
    controls.update(dt)
  }
  const phase = T.MathUtils.smoothstep(now - epoch, 0, 1150)
  group.scale.setScalar(1 + 0.16 * (1 - phase))
  if (model instanceof SplatMesh) model.opacity = phase
  renderer.render(scene, cam)
}
resize()
reset()
$('#mina').onclick = () => {
  comparing = shaded = true
  $('#compare').setAttribute('aria-pressed', 'true')
  $('#shadow').setAttribute('aria-pressed', 'true')
  load('mina', 'Mina')
}
$('#return-fit').onclick = () => (location.hash = 'stylist')
export function openStudy() {
  const activeFile = host.fittingFile
  if (activeFile) {
    delete host.fittingFile
    load(activeFile, activeFile.name)
    return
  }
  if (location.hash === '#splats?study=mina') $('#mina').click()
  else if (!model && !token) load(0, 'Balance')
}
requestAnimationFrame(tick)
