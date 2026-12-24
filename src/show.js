import './show.css'
import { drawing } from './pieces.js'
import { draftFor, blockFor, fields, names } from './spec.js'
import { designs, people, person, design, textiles, avatarKeys, garmentKeys, pick } from './look.js'
const bar = (labels, attr) =>
  labels.map((t, i) => '<button data-' + attr + '="' + i + '">' + t + '</button>').join('')
export const showcase = `<section id="folio" hidden aria-label="Client presentation">
  <div id="showtop">
    <b>AF <span> / AFTERFORM</span></b>
    <div class="show-switch">${bar(['Pattern', 'Both', 'Model'], 'display')}</div>
    <div><button id="scene-change">Room</button><button id="send-show">Share ↗</button><button id="exit-show">Edit</button></div>
  </div>
  <div id="show-sheet"><div id="show-flat"></div><div id="show-values"></div></div>
  <div id="show-foot"><div class="show-label"><small></small><h2></h2><span></span></div>
    <div class="show-options">
      <div class="show-angles">${bar(['Front', '¾', 'Side', 'Back', 'Detail', 'Turn'], 'shot')}</div>
      <div class="show-rack"><div class="rack-type">${bar(['Looks', 'Models'], 'rack')}</div><div id="rail-photos"></div></div>
    </div>
  </div></section>`

export function showcaseMode({ $, all, get, apply, stage, title, tab, share }) {
  let hero,
    showing = false,
    rack = 0,
    outfit = 0,
    who = 0,
    shot = 0,
    display = 2
  const host = $('#folio').parentElement
  const select = (key, i) =>
    all('[data-' + key + ']').forEach((b) =>
      b.setAttribute('aria-pressed', +b.getAttribute('data-' + key) === i),
    )
  function refresh() {
    const s = get(),
      g = blockFor(s),
      d = draftFor(s, g)
    host.dataset.display = display
    host.dataset.scene = s.room
    $('#scene-change').textContent = ['Black', 'Villa', 'Dusk'][s.room]
    $('.show-label small').textContent =
      'LOOK ' +
      String(outfit + 1).padStart(2, '0') +
      ' / ' +
      String(designs.length + 1).padStart(2, '0')
    $('.show-label h2').textContent = title()
    $('.show-label span').textContent =
      (s.portrait ? 'Custom' : people[s.avatar][0]) +
      ' · ' +
      textiles[s.fabric][0] +
      ' · ' +
      s.height +
      ' cm'
    $('#show-flat').innerHTML = drawing(g, d, null, '')
      .replaceAll('tabindex="0"', '')
      .replaceAll('role="button"', '')
    $('#show-values').innerHTML =
      '<b>' +
      (s.draft ? 'Finished dimensions' : 'Base block estimate') +
      ' · cm</b>' +
      fields(g)
        .map((k) => '<span>' + names[k][0] + ' <strong>' + d[k] + '</strong></span>')
        .join('')
    select('display', display)
    select('rack', rack)
    select('choice', rack ? who : outfit)
    select('shot', shot)
    stage.resize()
  }
  function thumbnails() {
    const path = import.meta.env.BASE_URL
    const list = rack ? people : designs
    $('#rail-photos').innerHTML =
      '<button data-choice="0" aria-label="Original design">01</button>' +
      list
        .map(
          ([name], i) =>
            '<button aria-label="' +
            name +
            '" data-choice="' +
            (i + 1) +
            '">' +
            (rack
              ? '<i style="background-image:url(' +
                path +
                'atlas.webp);background-position:' +
                (100 * i) / 3 +
                '% 50%"></i>'
              : '<img src="' + path + 'cut-' + i + '.jpg" alt="">') +
            '</button>',
        )
        .join('')
    refresh()
  }
  async function choose(i) {
    if (rack) who = i
    else outfit = i
    const patch =
      i === 0 ? pick(hero, rack ? avatarKeys : garmentKeys) : rack ? person(i - 1) : design(i - 1)
    await apply({ ...patch, angle: 0 }, true)
    shot = 0
    stage.controls.autoRotate = false
    stage.view(0)
    refresh()
  }
  $('#rail-photos').onclick = (e) => {
    const b = e.target.closest('[data-choice]')
    if (b) choose(+b.dataset.choice)
  }
  for (const b of all('[data-rack]'))
    b.onclick = () => {
      rack = +b.dataset.rack
      thumbnails()
    }
  for (const b of all('[data-display]'))
    b.onclick = () => {
      display = +b.dataset.display
      refresh()
    }
  for (const b of all('[data-shot]'))
    b.onclick = () => {
      if (display === 0) display = 2
      const index = +b.dataset.shot
      shot = shot === 5 && index === 5 ? 0 : index
      stage.controls.autoRotate = shot === 5
      refresh()
      if (shot !== 5) stage.view([0, 1, 2, 5, 0][shot], shot === 4 ? 'garment' : false)
    }
  $('#scene-change').onclick = async () => {
    await apply({ room: (get().room + 1) % 3 })
    refresh()
  }
  $('#send-show').onclick = () => share()
  function close() {
    if (!showing) return
    showing = false
    stage.controls.autoRotate = false
    $('#rotate-look').setAttribute('aria-pressed', 'false')
    host.classList.remove('presenting')
    $('#folio').hidden = true
    document.body.classList.remove('client-mode')
    tab(get().draft ? 'pattern' : 'design')
    stage.resize()
    stage.view(get().angle)
  }
  $('#exit-show').onclick = close
  window.addEventListener('keydown', (e) => {
    if (!showing || document.querySelector('dialog[open]')) return
    if (e.key === 'Escape') close()
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      const n = (rack ? people : designs).length + 1
      choose(((rack ? who : outfit) + (e.key === 'ArrowRight' ? 1 : -1) + n) % n)
    }
  })
  window.addEventListener('hashchange', close)
  async function open() {
    tab('design')
    showing = true
    hero = structuredClone(get())
    who = outfit = rack = 0
    shot = hero.angle === 5 ? 3 : hero.angle <= 2 ? hero.angle : 0
    display = hero.draft ? 1 : 2
    stage.controls.autoRotate = false
    host.classList.add('presenting')
    document.body.classList.add('client-mode')
    $('#folio').hidden = false
    thumbnails()
    await apply({ study: 0 }, true)
    refresh()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  return { open, close, isOpen: () => showing }
}
