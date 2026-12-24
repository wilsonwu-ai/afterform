import * as T from 'three'
import vert from './hand.vert?raw'
import frag from './hand.frag?raw'

export const layers = ['Wire', 'Prism', 'Plaster', 'Chrome', 'Ember', 'Porcelain']
export const duration = 9.6
const tones = [
  [0.73, 0.58, 1],
  [1, 0.67, 0.35],
  [0.36, 0.82, 1],
  [1, 0.23, 0.05],
  [1, 0.62, 0.29],
  [0.32, 0.8, 1],
]
export function phase(t, still = -1) {
  const k = Math.floor(t / 1.6) % 6
  const direction = k % 2 ? -1 : 1
  const mix = T.MathUtils.clamp((t - k * 1.6 - 0.06) / 1.24, 0, 1)
  return {
    fromLayer: still < 0 ? k : still,
    toLayer: still < 0 ? (k + 1) % 6 : still,
    direction,
    sweep: still < 0 ? direction * (-1.96 + mix * 3.86) : -5,
    glow: new T.Vector3(...tones[k]),
  }
}

let handData
async function geometry(indexed = false) {
  handData ??= fetch(import.meta.env.BASE_URL + 'hand.bin').then((res) => {
    if (!res.ok) throw Error('Missing hand geometry')
    return res.arrayBuffer()
  })
  const data = await handData
  const [n, count] = new Uint32Array(data, 0, 2)
  const joints = Array.from({ length: 20 }, (_, i) =>
    new T.Vector3().fromArray(new Float32Array(data, 8 + 12 * i, 3)),
  )
  const raw = new Float32Array(data, 248, n * 4)
  const points = new Float32Array(n * 3),
    mask = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    points.set(raw.subarray(i * 4, i * 4 + 3), 3 * i)
    mask[i] = raw[i * 4 + 3]
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(new T.BufferAttribute(new Uint16Array(data, 248 + 28 * n, count), 1))
  geo.setAttribute('position', new T.BufferAttribute(points, 3))
  geo.setAttribute('nail', new T.BufferAttribute(mask, 1))
  geo.setAttribute('bones', new T.BufferAttribute(new Uint8Array(data, 248 + 16 * n, 4 * n), 4))
  geo.setAttribute(
    'weights',
    new T.BufferAttribute(new Uint16Array(data, 248 + 20 * n, 4 * n), 4, true),
  )
  geo.computeVertexNormals()
  if (indexed) return { geo, joints }
  const mesh = geo.toNonIndexed(),
    bary = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) bary[i * 3 + (i % 3)] = 1
  mesh.setAttribute('bary', new T.BufferAttribute(bary, 3))
  const sparks = new T.BufferGeometry()
  for (const name of ['position', 'bones', 'weights'])
    sparks.setAttribute(name, geo.attributes[name])
  return { mesh, sparks, joints }
}

const uniforms = (obj) =>
  Object.fromEntries(Object.entries(obj).map(([name, value]) => [name, { value }]))
const sparkVertex =
  vert.slice(0, vert.indexOf('void main')) +
  `
uniform float sweep,direction,time;
varying float hot;
void main(){
  float rnd=fract(sin(dot(position,vec3(25.987,78.13,39.13)))*43758.53);
  float age=direction*(sweep-position.y)+.025;
  vec4 p=modelMatrix*skin()*vec4(position,1.);
  hot=step(0.,age)*step(.82,rnd)*(1.-smoothstep(0.,.38,age))*(1.-smoothstep(1.22,1.62,position.y));
  p.xy+=max(age,0.)*vec2(sin(rnd*930.),cos(rnd*841.))*.89;
  p.z+=.045;
  gl_Position=projectionMatrix*viewMatrix*p;
  gl_PointSize=hot*(2.5+4.*fract(391.*rnd));
}`
const sparkFragment = `varying float hot; uniform vec3 glow;
void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(glow+vec3(.46),a*hot);}`
const temp = new T.Matrix4()
function articulate(pose, joints, t, front, edit) {
  const s = front ? 0 : 2.2,
    w = (Math.PI * 2 * t) / duration
  pose[0].makeRotationZ((front ? -0.54 : -0.52) + 0.045 * Math.sin(w + s))
  for (let i = 0; i < 5; i++) {
    const bend = edit ? edit.curls[i] : 0.5 + 0.5 * Math.sin(w * 2 + s + i * 0.31)
    for (let j = 0; j < 3; j++) {
      const a = i * 3 + 2 + j,
        pivot = joints[4 * i + j]
      const curl = edit
        ? i === 0
          ? -0.17 + bend * 0.49
          : [-0.28, -0.2, -0.11][j] + bend * [1.36, 1.47, 0.96][j]
        : i === 0
          ? -0.13
          : [-0.27, -0.075, -0.11][j] + bend * [0.29, 0.32, 0.17][j]
      const spread = edit
        ? j !== 0
          ? 0
          : i === 0
            ? 0.05 + bend * 0.68
            : (2.4 - i) * (0.038 + 0.074 * bend)
        : j === 0
          ? i === 0
            ? 0.22
            : (2.4 - i) * (0.071 + 0.038 * Math.sin(w + s))
          : 0.012
      pose[a]
        .makeTranslation(...pivot)
        .multiply(temp.makeRotationZ(spread))
        .multiply(temp.makeRotationX(curl))
        .multiply(temp.makeTranslation(-pivot.x, -pivot.y, -pivot.z))
      if (j > 0) pose[a].premultiply(pose[a - 1])
    }
  }
}

const quadVert = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
const backdrop = `varying vec2 vUv;
void main(){
  vec2 p=vUv-.5;
  float f=sin(p.x*16.+sin(p.y*3.+.5)*1.3)+.37*sin(p.x*31.+p.y*5.);
  float curtain=smoothstep(-1.4,1.1,f);
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  vec3 c=vec3(.035,.036,.043)+vec3(.069,.065,.061)*curtain;
  c+=.042*(1.-smoothstep(.0,.6,length(p)))+.011*(grain-.5);
  gl_FragColor=vec4(c,1.);
}`
const composite = `varying vec2 vUv;
uniform sampler2D frame;
uniform sampler2D blur;
uniform vec2 stepUV;
uniform bool horizontal;
void main(){
  vec3 sum=vec3(0.);
  for(int i=-7;i<=7;i++){
    float d=float(i);
    vec3 s=texture2D(blur,vUv+stepUV*d).rgb;
    if(horizontal)s=max(s-.94,0.);
    sum+=s*exp(-.075*d*d)*.156;
  }
  gl_FragColor=vec4(horizontal?sum:texture2D(frame,vUv).rgb+sum*1.75,1.);
}`

export async function createHands(renderer) {
  const { mesh, sparks, joints } = await geometry()
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 50)
  cam.position.z = 8
  const stage = new T.Group()
  scene.add(stage)
  const hands = [false, true].map((front) => {
    const group = new T.Group()
    const pose = Array.from({ length: 17 }, () => new T.Matrix4())
    const u = uniforms({ time: 0, ...phase(0), pose })
    const skin = new T.Mesh(
      mesh,
      new T.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: u,
        transparent: true,
      }),
    )
    skin.renderOrder = front ? 2 : 1
    const points = new T.Points(
      sparks,
      new T.ShaderMaterial({
        vertexShader: sparkVertex,
        fragmentShader: sparkFragment,
        uniforms: u,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    )
    points.renderOrder = 3
    group.add(skin, points)
    group.scale.x = front ? 1 : -1
    stage.add(group)
    return { group, front, pose, u }
  })
  const quad = new T.PlaneGeometry(2, 2)
  const back = new T.Mesh(
    quad,
    new T.ShaderMaterial({
      vertexShader: quadVert,
      fragmentShader: backdrop,
      depthTest: false,
      depthWrite: false,
    }),
  )
  back.frustumCulled = false
  back.renderOrder = -1
  scene.add(back)
  const frame = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType })
  const blur = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const u = uniforms({
    frame: frame.texture,
    blur: frame.texture,
    horizontal: true,
    stepUV: new T.Vector2(),
  })
  const pass = new T.Mesh(
    quad,
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: quadVert,
      fragmentShader: composite,
      depthTest: false,
    }),
  )
  pass.frustumCulled = false
  return (t, still, yaw, tilt, zoom, edit) => {
    const { width, height } = renderer.domElement
    const aspect = width / height
    const h = Math.max(1.99, 1.78 / aspect) / zoom
    cam.left = -h * aspect
    cam.right = h * aspect
    cam.top = h
    cam.bottom = -h
    cam.updateProjectionMatrix()
    frame.setSize(width, height)
    blur.setSize(Math.ceil(width / 2), Math.ceil(height / 2))
    stage.rotation.set(tilt, yaw, 0)
    const params = phase(t, still)
    const w = (Math.PI * 2 * t) / duration
    for (const { group, front, pose, u } of hands) {
      Object.entries(params).forEach(([key, val]) => (u[key].value = val))
      u.time.value = t
      group.visible = !edit || front
      group.scale.x = front && !edit?.mirror ? 1 : -1
      articulate(pose, joints, t, front, edit)
      if (edit) {
        pose[0].makeRotationZ(-0.12)
        group.position.set(0.04, -0.19, 0)
        group.rotation.set(0, 0, Math.PI)
      } else if (front) {
        group.position.set(
          0.195 + 0.11 * Math.sin(w + 0.3),
          0.51 - 0.23 * Math.sin(2 * w - 0.9),
          0.54,
        )
        group.rotation.set(-0.09, 0.11 * Math.sin(w), -0.54 + 0.095 * Math.sin(w * 2))
      } else {
        group.position.set(-0.046 + 0.05 * Math.cos(w), 0.075 + 0.05 * Math.cos(w * 2), -0.15)
        group.rotation.set(-0.16, 0.12 * Math.sin(w + 0.7), 0.038 - 0.075 * Math.sin(w))
      }
    }
    renderer.setRenderTarget(frame)
    renderer.render(scene, cam)
    u.horizontal.value = true
    u.blur.value = frame.texture
    u.stepUV.value.set(2 / width, 0)
    renderer.setRenderTarget(blur)
    renderer.render(pass, cam)
    u.horizontal.value = false
    u.blur.value = blur.texture
    u.stepUV.value.set(0, 2 / height)
    renderer.setRenderTarget(null)
    renderer.render(pass, cam)
  }
}

// Bake the same hand rig for a static fitting pose and GLB export.
export async function handFactory() {
  const { geo, joints } = await geometry(true)
  const { position, bones, weights } = geo.attributes
  const pose = Array.from({ length: 17 }, () => new T.Matrix4())
  const p = new T.Vector3(),
    q = new T.Vector3(),
    sum = new T.Vector3()
  return (grip, fingers) => {
    articulate(pose, joints, 0, true, {
      curls: fingers?.map((n) => n / 100) || [grip * 0.6, grip * 0.86, grip, grip, grip],
    })
    pose[0].identity()
    const shape = new T.BufferGeometry()
    const coord = position.clone()
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i)
      sum.set(0, 0, 0)
      for (let j = 0; j < 4; j++) {
        q.copy(p).applyMatrix4(pose[bones.array[i * 4 + j]])
        sum.addScaledVector(q, weights.getComponent(i, j))
      }
      const taper = T.MathUtils.clamp(1 - (p.y - 0.008) * 3, 0, 1)
      coord.setXYZ(i, sum.x * 0.1 * taper, Math.min(0.023, sum.y * 0.1), sum.z * 0.1 * taper)
    }
    shape.setAttribute('position', coord)
    shape.setIndex(geo.index.clone())
    shape.computeVertexNormals()
    return shape
  }
}
