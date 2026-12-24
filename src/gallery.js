import { poses } from './figure.js'
import { views, photo } from './photo.js'
import { save } from './save.js'

const host = document.querySelector('#poses')
const pageSize = 18
let filter = 'All',
  angle = 0,
  page = 0,
  mode = 'clay',
  selected,
  version = 0
const categories = ['All', ...new Set(poses.map((p) => p.category))]
host.innerHTML = `<div class="gallery"><div class="pair"><h1>Pose library <small></small></h1>
<input id="search" type="search" placeholder="Find a pose" aria-label="Search poses"></div>
<div class="pair filters"><div class="choices" id="categories">${categories.map((c) => '<button>' + c + '</button>').join('')}</div>
<div class="choices"><select id="angle" aria-label="View">${views.map((v) => '<option>' + v + '</option>').join('')}</select>
<button id="ink">Line art</button><button id="depth">Depth</button></div></div>
<section id="grid"></section><div class="choices pages"><button id="prev">← Previous</button><output></output><button id="next">Next →</button></div></div>
<dialog id="detail"><div class="pair"><h2></h2><button id="dismiss" aria-label="Close">✕</button></div><div id="strip"></div>
<div class="choices"><button class="solid" id="fit-pose">Try on avatar</button><button id="send">Try in Drape ↗</button><button id="compose">Use in Atlas ↗</button><button id="sheet" class="solid">Save five views ↓</button></div></dialog>`
const $ = (q) => host.querySelector(q)
function inspect(p) {
  selected = p
  $('#detail h2').textContent = p.gesture + ' · ' + p.stance
  $('#strip').innerHTML = views
    .map(
      (v, i) =>
        '<figure><button aria-label="Save ' +
        v +
        ' PNG" data-angle="' +
        i +
        '"><img src="' +
        photo(p, i, 510, 700, mode) +
        '" alt="' +
        v +
        '"></button><figcaption>' +
        v +
        '</figcaption></figure>',
    )
    .join('')
  $('#detail').showModal()
}
$('#sheet').onclick = async () => {
  const sheet = document.createElement('canvas')
  sheet.width = views.length * 800
  sheet.height = 1100
  const ctx = sheet.getContext('2d')
  for (let i = 0; i < views.length; i++) {
    const img = new Image()
    img.src = photo(selected, i, 800, 1100, mode)
    await img.decode()
    ctx.drawImage(img, i * 800, 0)
  }
  save(sheet.toDataURL(), selected.gesture + ' ' + selected.stance + '.png')
}
$('#strip').onclick = (e) => {
  const button = e.target.closest('button[data-angle]')
  if (!button) return
  const i = +button.dataset.angle
  save(
    photo(selected, i, 1024, 1408, mode),
    [selected.gesture, selected.stance, views[i], mode].join(' ') + '.png',
  )
}
$('#compose').onclick = () => {
  $('#detail').close()
  location.hash = 'atlas?pose=' + selected.id + '&view=' + angle
}
$('#fit-pose').onclick = () => {
  $('#detail').close()
  location.hash = 'stylist?pose=' + selected.id + '&view=' + angle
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
  for (const id of ['ink', 'depth']) $('#' + id).setAttribute('aria-pressed', mode === id)
  for (const b of host.querySelectorAll('#categories button'))
    b.setAttribute('aria-pressed', b.textContent === filter)
  $('#grid').replaceChildren()
  if (!matches.length) $('#grid').textContent = 'No poses found. Try another gesture or category.'
  for (const p of matches.slice(page * pageSize, (page + 1) * pageSize)) {
    if (version !== revision || host.hidden) return
    const b = document.createElement('button')
    b.innerHTML =
      '<img alt="" src="' +
      photo(p, angle, 294, 360, mode) +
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
for (const id of ['ink', 'depth'])
  $('#' + id).onclick = () => {
    mode = mode === id ? 'clay' : id
    gallery()
  }
