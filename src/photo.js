import * as T from 'three'
import { mannequin, release, lights } from './figure.js'
export const views = ['Front', 'Three-quarter', 'Side', 'High angle', 'Low angle']
let renderer
const scene = new T.Scene(),
  camera = new T.OrthographicCamera()
lights(scene)
const depthMap = new T.ShaderMaterial({
  side: T.DoubleSide,
  vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'void main(){gl_FragColor=vec4(vec3(1.0-gl_FragCoord.z),1.);}',
})
export function photo(p, i, width, height, mode = 'clay') {
  const line = mode === 'ink',
    depth = mode === 'depth'
  renderer ??= new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(width, height, false)
  renderer.setClearColor(depth ? 0x000000 : line ? 0xfffdf8 : 0xf4f3f0)
  const model = mannequin(p, line)
  const pivot = new T.Group()
  pivot.add(model)
  pivot.rotation.y = i < 3 ? (i * Math.PI) / 4 : 0.36
  pivot.rotation.x =
    (p.category === 'Reclining' ? 0.73 : 0) + (i === 3 ? 0.86 : i === 4 ? -0.65 : 0)
  scene.add(pivot)
  const box = new T.Box3().setFromObject(pivot, true)
  const size = box.getSize(new T.Vector3()),
    center = box.getCenter(new T.Vector3())
  const h = Math.max(size.y, (size.x * height) / width) * 0.575
  camera.left = (-h * width) / height
  camera.right = -camera.left
  camera.top = h
  camera.bottom = -h
  // Orthographic depth is linear. Frame the entire rotated figure, near pixels white.
  camera.near = 5 - size.z * 0.52
  camera.far = 5 + size.z * 0.6
  scene.overrideMaterial = depth ? depthMap : null
  camera.position.copy(center)
  camera.position.z += 5
  camera.updateProjectionMatrix()
  renderer.render(scene, camera)
  const url = renderer.domElement.toDataURL()
  release(pivot)
  return url
}
