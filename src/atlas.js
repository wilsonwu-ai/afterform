import { initial, slots, options, limits, parseRecipe, promptFor, recipeHash } from './recipe.js'
import { poses } from './figure.js'
import { photo, views } from './photo.js'
import { save } from './save.js'

const host = document.querySelector('#atlas')
const $ = (selector) => host.querySelector(selector)
let state = initial.slice()
const sprite = new Image()
const imagePath = import.meta.env.BASE_URL + 'atlas.webp'

host.innerHTML = `<div class="gallery">
<div class="pair atlas-title"><h1>Character Atlas</h1>
<div class="choices"><button id="wear" class="solid">Try on in 3D</button><button id="shuffle">Shuffle</button><button id="share" class="solid">Copy link ↗</button></div></div>
<p>Choose a character, portrait, outfit and pose to build a reference sheet.</p>
<div id="recipe">${slots
  .map(
    (label, row) => `<section>
<div class="pair"><small>0${row + 1} / ${label}</small><button data-choose="${row}">Browse ↗</button></div>
<button class="sample" data-choose="${row}" aria-label="Choose ${label.toLowerCase()}"></button>
<div class="pair step"><button data-step="-1" aria-label="Previous ${label}">←</button><b></b><button data-step="1" aria-label="Next ${label}">→</button></div>
</section>`,
  )
  .join('')}</div>
<section id="prompt-panel">
<div class="pair"><h2>Image prompt</h2><div class="choices">
<select id="recipe-view" aria-label="Pose view">${views.map((name) => `<option>${name}</option>`).join('')}</select>
<select id="language" aria-label="Prompt language"><option>English</option><option>中文</option></select></div></div>
<p id="prompt"></p>
<div class="pair"><div class="choices"><button class="solid" id="copy-text">Copy prompt</button><button id="board">Save sheet ↓</button></div><output role="status"></output></div>
<input id="manual-copy" aria-label="Select and copy" readonly hidden>
</section></div>
<dialog id="picker"><div class="pair"><h2></h2><button id="close-picker" aria-label="Close">✕</button></div>
<input type="search" aria-label="Search references" placeholder="Search in English or Chinese">
<div id="swatches"></div></dialog>`

function tile(button, row, col) {
  button.style.backgroundImage = 'url("' + imagePath + '")'
  button.style.backgroundPosition = (100 * col) / 3 + '% ' + row * 50 + '%'
}

const cards = [...host.querySelectorAll('#recipe section')]
function render() {
  const hash = recipeHash(state)
  if (location.hash !== hash) history.replaceState(null, '', hash)
  cards.forEach((card, row) => {
    const sample = card.querySelector('.sample')
    const name = options[row][state[row]][0]
    card.querySelector('b').textContent = name
    if (row === 3) {
      const key = state[3] + '-' + state[4]
      if (sample.dataset.key !== key) {
        const img = new Image()
        img.src = photo(poses[state[3]], state[4], 560, 560)
        img.alt = name
        sample.replaceChildren(img)
        sample.dataset.key = key
      }
    } else tile(sample, row, state[row])
  })
  $('#recipe-view').selectedIndex = state[4]
  $('#language').selectedIndex = state[5]
  $('#prompt').lang = state[5] ? 'zh' : 'en'
  $('#prompt').textContent = promptFor(state)
  $('#manual-copy').hidden = true
  $('output').value = ''
}

function pick(row) {
  if (row === 3) {
    location.hash = 'poses'
    return
  }
  const dialog = $('#picker'),
    search = $('#picker input')
  $('#picker h2').textContent = slots[row]
  search.value = ''
  const show = () => {
    const choices = options[row].flatMap((entry, i) => {
      if (!entry.join(' ').toLowerCase().includes(search.value.trim().toLowerCase())) return []
      const button = document.createElement('button')
      button.innerHTML = '<span></span><b>' + entry[0] + '</b>'
      button.setAttribute('aria-pressed', state[row] === i)
      tile(button.firstChild, row, i)
      button.onclick = () => {
        state[row] = i
        dialog.close()
        render()
      }
      return [button]
    })
    $('#swatches').replaceChildren(
      ...(choices.length ? choices : ['No matches. Try a different detail.']),
    )
  }
  search.oninput = show
  show()
  dialog.showModal()
}
$('#close-picker').onclick = () => $('#picker').close()
cards.forEach((card, row) => {
  card.querySelectorAll('[data-choose]').forEach((b) => (b.onclick = () => pick(row)))
  card.querySelectorAll('[data-step]').forEach(
    (b) =>
      (b.onclick = () => {
        state[row] = (state[row] + +b.dataset.step + limits[row]) % limits[row]
        render()
      }),
  )
})
$('#wear').onclick = () => {
  location.hash = recipeHash(state).replace('#atlas', '#stylist')
}
$('#shuffle').onclick = () => {
  state = state.map((x, i) => (i < 5 ? Math.floor(Math.random() * limits[i]) : x))
  render()
}
for (const [selector, i] of [
  ['#recipe-view', 4],
  ['#language', 5],
]) {
  $(selector).onchange = (e) => {
    state[i] = e.target.selectedIndex
    render()
  }
}
async function copy(text, description) {
  const field = $('#manual-copy')
  field.hidden = true
  try {
    await navigator.clipboard.writeText(text)
    $('output').value = description + ' copied'
  } catch {
    field.value = text
    field.hidden = false
    field.select()
    $('output').value = 'Copy the selected text below'
  }
}
$('#share').onclick = () => copy(location.origin + location.pathname + recipeHash(state), 'Link')
$('#copy-text').onclick = () => copy(promptFor(state), 'Prompt')
$('#board').onclick = async () => {
  const recipe = state.slice()
  try {
    const figure = $('#recipe img')
    await Promise.all([sprite.decode(), figure.decode()])
    const board = document.createElement('canvas')
    const size = sprite.naturalWidth / 4,
      gap = 16,
      stride = size + gap
    board.width = 2 * stride + gap
    board.height = board.width + 100
    const ctx = board.getContext('2d')
    ctx.fillStyle = '#f9f8f5'
    ctx.fillRect(0, 0, board.width, board.height)
    ctx.fillStyle = '#242425'
    slots.forEach((label, i) => {
      const x = gap + (i % 2) * stride,
        y = gap + Math.floor(i / 2) * (stride + 50)
      if (i === 3) ctx.drawImage(figure, x, y, size, size)
      else ctx.drawImage(sprite, size * recipe[i], size * i, size, size, x, y, size, size)
      ctx.font = '12px monospace'
      ctx.fillText(
        label.toUpperCase() + (i === 3 ? ' / ' + views[recipe[4]].toUpperCase() : ''),
        x,
        y + size + 17,
      )
      ctx.font = 'bold 19px sans-serif'
      ctx.fillText(options[i][recipe[i]][0], x, y + size + 40)
    })
    save(board.toDataURL(), 'afterform-atlas-' + recipe.slice(0, 5).join('-') + '.png')
  } catch {
    $('output').value = 'Could not load the sheet. Try again.'
  }
}
export function atlas() {
  if (!sprite.src) sprite.src = imagePath
  state = parseRecipe(location.hash, state)
  render()
}
