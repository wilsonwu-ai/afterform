import * as T from 'three'
import { poses, mannequin, release, lights } from './figure.js'
import { save } from './save.js'

const host = document.querySelector('#poses')
const pageSize = 18,
  views = ['Front', 'Three-quarter', 'Side']
let filter = 'All',
  angle = 0,
  page = 0,
  line = false,
  selected,
  version = 0
const categories = ['All', ...new Set(poses.map((p) => p.category))]
host.innerHTML = `<div class="gallery"><div class="pair"><h1>Pose library <small></small></h1>
<input id="search" type="search" placeholder="Find a pose" aria-label="Search poses"></div>
<div class="pair filters"><div class="choices" id="categories">${categories.map((c) => '<button>' + c + '</button>').join('')}</div>
<div class="choices"><select id="angle" aria-label="View">${views.map((v) => '<option>' + v + '</option>').join('')}</select>
<button id="ink">Line art</button></div></div>
<section id="grid"></section><div class="choices pages"><button id="prev">← Previous</button><output></output><button id="next">Next →</button></div></div>
<dialog id="detail"><div class="pair"><h2></h2><button id="dismiss" aria-label="Close">✕</button></div><div id="strip"></div>
<div class="pair"><button id="send">Try in Drape ↗</button><button id="sheet" class="solid">Save three views</button></div></dialog>`
const $ = (q) => host.querySelector(q)
let renderer
const scene = new T.Scene(),
  camera = new T.OrthographicCamera()
lights(scene)
function photo(p, i, width, height) {
  renderer ??= new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(width, height, false)
  renderer.setClearColor(line ? 0xfffdf8 : 0xf4f3f0)
  const model = mannequin(p, line)
  const pivot = new T.Group()
  pivot.add(model)
  pivot.rotation.y = (i * Math.PI) / 4
  if (p.category === 'Reclining') pivot.rotation.x = 0.73
  scene.add(pivot)
  const box = new T.Box3().setFromObject(pivot, true)
  const size = box.getSize(new T.Vector3()),
    center = box.getCenter(new T.Vector3())
  const h = Math.max(size.y, (size.x * height) / width) * 0.575
  camera.left = (-h * width) / height
  camera.right = -camera.left
  camera.top = h
  camera.bottom = -h
  camera.near = 0.1
  camera.far = 12
  camera.position.copy(center)
  camera.position.z += 5
  camera.updateProjectionMatrix()
  renderer.render(scene, camera)
  const url = renderer.domElement.toDataURL()
  release(pivot)
  return url
}
function inspect(p) {
  selected = p
  $('#detail h2').textContent = p.gesture + ' · ' + p.stance
  $('#strip').innerHTML = views
    .map(
      (v, i) =>
        '<figure><img src="' +
        photo(p, i, 510, 700) +
        '" alt="' +
        v +
        '"><figcaption>' +
        v +
        '</figcaption></figure>',
    )
    .join('')
  $('#detail').showModal()
}
$('#sheet').onclick = async () => {
  const sheet = document.createElement('canvas')
  sheet.width = 2400
  sheet.height = 1100
  const ctx = sheet.getContext('2d')
  for (let i = 0; i < 3; i++) {
    const img = new Image()
    img.src = photo(selected, i, 800, 1100)
    await img.decode()
    ctx.drawImage(img, i * 800, 0)
  }
  save(sheet.toDataURL(), selected.gesture + ' ' + selected.stance + '.png')
}
$('#send').onclick = () => {
  $('#detail').close()
  window.dispatchEvent(new CustomEvent('try-pose', { detail: selected }))
  location.hash = 'drape'
}
$('#dismiss').onclick = () => $('#detail').close()
export async function gallery() {
  const revision = ++version
  const terms = $('#search').value.toLowerCase().trim().split(/\s+/)
  const matches = poses.filter(
    (p) =>
      (filter === 'All' || p.category === filter) &&
      terms.every((q) => (p.gesture + ' ' + p.stance + ' ' + p.category).toLowerCase().includes(q)),
  )
  $('small').textContent = matches.length
  $('#prev').disabled = !page
  $('#next').disabled = (page + 1) * pageSize >= matches.length
  $('output').textContent = page + 1 + ' / ' + Math.max(1, Math.ceil(matches.length / pageSize))
  $('#ink').setAttribute('aria-pressed', line)
  for (const b of host.querySelectorAll('#categories button'))
    b.setAttribute('aria-pressed', b.textContent === filter)
  $('#grid').replaceChildren()
  if (!matches.length) $('#grid').textContent = 'No poses found. Try another gesture or category.'
  for (const p of matches.slice(page * pageSize, (page + 1) * pageSize)) {
    if (version !== revision || host.hidden) return
    const b = document.createElement('button')
    b.innerHTML =
      '<img alt="" src="' +
      photo(p, angle, 294, 360) +
      '"><span>' +
      p.gesture +
      '<small>' +
      p.stance +
      '</small></span>'
    b.onclick = () => inspect(p)
    $('#grid').append(b)
    if ($('#grid').childElementCount % 3 === 0) await new Promise(requestAnimationFrame)
  }
}
$('#prev').onclick = () => {
  page--
  host.scrollTop = 0
  gallery()
}
$('#next').onclick = () => {
  page++
  host.scrollTop = 0
  gallery()
}
$('#search').oninput = () => {
  page = 0
  gallery()
}
$('#categories').onclick = (e) => {
  if (e.target.matches('button')) {
    page = 0
    filter = e.target.textContent
    gallery()
  }
}
$('#angle').onchange = (e) => {
  angle = e.target.selectedIndex
  gallery()
}
$('#ink').onclick = () => {
  line = !line
  gallery()
}
