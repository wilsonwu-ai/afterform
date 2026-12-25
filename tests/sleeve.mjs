import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = process.env.STUDIO_URL
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 5316 } })
const base = process.env.STUDIO_URL || server.resolvedUrls.local[0]
const url = base + '#stylist?panel=pattern&study=sleeve'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await browser.newPage({ viewport: { width: 1430, height: 885 } })
  p.setDefaultTimeout(18000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url().split('?')[0])
  })
  p.on('console', (m) => {
    if (m.text().includes('Shader Error')) errors.push(m.text().slice(0, 240))
  })
  const click = (sel) => p.locator(sel).first().click()
  const dim = async (k) => Number(await p.inputValue('[data-dim="' + k + '"]'))
  const download = async (sel) => {
    const [file] = await Promise.all([p.waitForEvent('download'), click(sel)])
    return readFileSync(await file.path())
  }
  async function drag(sel, dx, dy) {
    const target = p.locator(sel).first()
    await target.scrollIntoViewIfNeeded()
    const box = await target.boundingBox()
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + dx, y + dy, { steps: 5 })
    await p.mouse.up()
    await p.waitForTimeout(300)
  }
  await p.goto(url)
  await p.waitForSelector('.runway.toile [data-pin=spread]')
  assert.equal(await p.locator('#paper [data-piece]').count(), 2)
  assert.equal(await dim('spread'), 6)
  const path = () => p.getAttribute('#paper [data-panel-id=capFront] path', 'd')
  const before = await path()
  await drag('[data-pin=spread]', 32, 0)
  assert.ok((await dim('spread')) > 6)
  assert.notEqual(await path(), before)
  assert.equal(await dim('cuff'), 42)
  await click('#undo-piece')
  assert.equal(await dim('spread'), 6)
  await click('#redo-piece')
  assert.ok((await dim('spread')) > 6)
  await drag('#paper [data-grip=opening]', 0, -22)
  assert.ok((await dim('opening')) < 8)
  assert.equal(await p.inputValue('[data-cap=opening]'), String(await dim('opening')))
  const previous = await dim('opening')
  await drag('[data-pin=opening]', 0, 16)
  assert.ok((await dim('opening')) > previous)
  await p.locator('[data-cap=spread]').press('End')
  await p.waitForFunction(() => document.querySelector('[data-dim=spread]').value === '16')
  await click('[data-arm="2"]')
  await p.waitForSelector('[data-pin=opening][data-direction="-1"]')
  await click('#pin-mode')
  await p.waitForSelector('[data-pin=opening]', { state: 'hidden' })
  await click('#pin-mode')
  await click('#map-pieces')
  assert.notEqual(
    await p.getAttribute('#paper [data-panel-id=capFront] path', 'fill'),
    await p.getAttribute('#paper [data-panel-id=capBack] path', 'fill'),
  )
  await click('#fabric-mode')
  await p.waitForSelector('.runway:not(.toile) [data-pin=opening]')
  await click('[data-arm="0"]')
  const csv = await download('#get-spec')
  assert.match(csv.toString(), /Cap spread,16/)
  assert.match(csv.toString(), /Sleeved side,Both/)
  const svg = (await download('#get-svg')).toString()
  assert.match(svg, /Front cap × 2/)
  assert.match(svg, /Back cap × 2/)
  assert.doesNotMatch(svg, /NaN|undefined|data-grip/)
  const glb = await download('#model-file')
  assert.ok(glb.includes('Left front sleeve panel') && glb.includes('Right back sleeve panel'))
  await click('[data-type=shape] button:first-child')
  await p.waitForSelector('#cap-settings', { state: 'hidden' })
  await p.setInputFiles('#pack-file', { name: 'sleeve.csv', mimeType: 'text/csv', buffer: csv })
  await p.waitForSelector('#review[open]')
  assert.equal(await p.inputValue('[data-proposal=spread]'), '16')
  await click('#review form button')
  await p.waitForSelector('#cap-settings')
  assert.equal(await dim('spread'), 16)
  console.log(
    'Passed 3D and 2D handles, sliders, undo, both sides, panel colors, SVG, GLB and tech pack round trip',
  )
  await click('#present-look')
  await p.waitForSelector('[data-shot="4"][aria-pressed=true]')
  await p.waitForSelector('#show-sheet')
  assert.equal(await p.locator('#show-flat [data-piece]').count(), 2)
  assert.match(await p.textContent('#show-values'), /Cap spread 16/)
  await click('[data-shot="0"]')
  assert.ok((await p.locator('#show-flat [data-piece]').count()) > 2)
  await click('[data-shot="4"]')
  if (process.env.CLOUD_CHECK === '1') {
    await click('#send-show')
    await click('#confirm-save')
    await p.waitForSelector('#link-box input')
    const link = await p.inputValue('#link-box input')
    const client = await browser.newPage()
    try {
      await client.goto(link)
      await client.waitForSelector('#show-sheet')
      await client.waitForSelector('[data-shot="4"][aria-pressed=true]')
      assert.equal(await client.textContent('#show-values'), await p.textContent('#show-values'))
      assert.equal(await client.locator('#show-flat [data-piece]').count(), 2)
    } finally {
      await click('#cancel-save')
      await click('#exit-show')
      await click('[data-tab=saved]')
      await click('#library button:text-is("Revoke")')
      await click('#library button:text-is("Confirm revoke")')
      await p.waitForFunction(() =>
        document.querySelector('#library').textContent.includes('will appear here'),
      )
    }
    await client.reload()
    await client.waitForFunction(() =>
      document.querySelector('#working')?.textContent.includes('revoked'),
    )
    await client.close()
    console.log('Passed shared sleeve presentation and revocation')
  } else await click('#exit-show')
  await p.goto(url + '&start=1')
  await p.waitForSelector('.runway.toile [data-pin=opening]')
  for (const width of [320, 390, 768, 1080, 1430]) {
    await p.setViewportSize({ width, height: 844 })
    await p.waitForTimeout(250)
    const bounds = await p.locator('[data-pin=opening]').boundingBox()
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width, 'pin at ' + width)
    assert.ok(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('.inspector').scrollWidth <=
            document.querySelector('.inspector').clientWidth + 1,
      ),
      'overflow at ' + width,
    )
  }
  await click('[data-block="4"]')
  await p.waitForSelector('#split-study', { state: 'hidden' })
  await click('[data-block="2"]')
  await click('#split-study')
  await p.waitForSelector('#cap-settings')
  assert.equal(await p.locator('#paper [data-piece]').count(), 2)
  assert.deepEqual(errors, [])
  console.log('Passed sleeve camera, shirt and dress blocks, and 320 to 1430 pixel widths')
} finally {
  await browser.close()
  await server?.close()
}
