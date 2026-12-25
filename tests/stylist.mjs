// Run against the live site with STUDIO_URL. CLOUD_CHECK=1 creates, tests and
// revokes one share of the synthetic sample in an isolated browser context.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = process.env.STUDIO_URL
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 5299 } })
const url = process.env.STUDIO_URL || server.resolvedUrls.local[0]
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--enable-unsafe-webgpu'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1320, height: 840 } })
  p.setDefaultTimeout(24000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url().split('?')[0] + ' ' + r.status())
  })
  const tab = (key) => p.click('[data-tab="' + key + '"]')
  const nav = (key) => p.click('nav a[href="#' + key + '"]')
  await p.goto(url)
  await p.waitForSelector('.runway canvas')
  await p.waitForSelector('#working[hidden]', { state: 'attached' })
  assert.equal(await p.textContent('.caption h1'), 'Olive pleats')
  await p.click('#compare-look')
  await p.click('[data-cut="3"]')
  await p.click('[data-fabric="5"]')
  await p.waitForSelector('.compare-labels')
  await p.click('#compare-look')
  await tab('avatar')
  await p.click('[data-person="2"]')
  await p.waitForFunction(() =>
    document.querySelector('.caption span').textContent.includes('Rowan'),
  )
  await p.waitForSelector('.runway[data-render="studio"]')
  await p.click('[data-hair="1"]')
  await p.waitForSelector('.runway[data-render="sculpt"]')
  await p.click('[data-realism="1"]')
  await p.waitForSelector('.runway[data-render="studio"]')
  const portrait = await p.locator('.people i').first().screenshot()
  await p.setInputFiles('#portrait-file', {
    name: 'sample.png',
    mimeType: 'image/png',
    buffer: portrait,
  })
  await p.waitForFunction(
    () =>
      document.querySelector('#working').textContent.startsWith('Preview ready') ||
      !document.querySelector('#working').textContent.includes('Fitting face'),
  )
  assert.match(await p.textContent('.caption span'), /Custom/, await p.textContent('#working'))
  await p.waitForSelector('.runway[data-render="studio"]')
  await p.click('#present-look')
  await p.click('[data-shot="6"]')
  await p.waitForSelector('.runway[data-render="gaussians"][data-splats]')
  await p.click('#exit-show')
  await tab('avatar')
  const [glb] = await Promise.all([p.waitForEvent('download'), p.click('#head-file')])
  assert.match(glb.suggestedFilename(), /Portrait.glb/)
  console.log('Passed portrait fitting and GLB export')
  await p.click('[data-angle="0"]')
  await tab('design')
  await p.click('#add-design')
  await p.setInputFiles('#pattern-file', 'examples/skirt.dxf')
  await p.waitForFunction(() => document.querySelector('#fit-note').textContent.includes('DXF'))
  assert.equal(await p.inputValue('[data-field="length"]'), '62')
  await p.setInputFiles('#fabric-file', 'public/cut-0.jpg')
  await p.waitForSelector('#print-settings')
  await tab('pose')
  await p.selectOption('#pose-index', '106')
  await p.click('#to-viewer')
  await p.waitForFunction(() =>
    document.querySelector('#filename')?.textContent.includes('Afterform look.glb'),
  )
  await p.click('#return-fit')
  await p.waitForSelector('#stylist')
  assert.equal(await p.inputValue('#pose-index'), '106')
  console.log('Passed print, DXF and Viewer transfer')
  await nav('atlas')
  await p.click('button[aria-label="Next Character"]')
  await p.click('#wear')
  await p.waitForFunction(() =>
    document.querySelector('.caption span').textContent.includes('Idris'),
  )
  await p.click('#to-drape')
  await p.waitForSelector('#drape')
  await p.click('#wear-drape')
  await p.waitForSelector('#stylist')
  await nav('poses')
  await p.fill('#search', 'wave neutral')
  await p.click('#grid button')
  await p.click('#fit-pose')
  await p.waitForFunction(() => document.querySelector('#pose-index').value === '2')
  console.log('Passed Atlas, Drape and pose transfers')
  if (process.env.CLOUD_CHECK === '1') {
    await p.click('#share-look')
    await p.click('#confirm-save')
    await p.waitForSelector('#link-box input')
    const link = await p.inputValue('#link-box input')
    const client = await browser.newPage()
    try {
      await client.goto(link)
      await client.waitForFunction(() =>
        document.querySelector('.caption span')?.textContent.includes('Idris'),
      )
      assert.equal(await client.inputValue('#pose-index'), '2')
      await client.click('[data-tab="saved"]')
      await client.waitForFunction(() =>
        document.querySelector('#library').textContent.includes('will appear here'),
      )
    } finally {
      await p.click('#cancel-save')
      await tab('saved')
      await p.click('#library button:text-is("Revoke")')
      await p.click('#library button:text-is("Confirm revoke")')
      await p.waitForFunction(() =>
        document.querySelector('#library').textContent.includes('will appear here'),
      )
    }
    await client.reload()
    await client.waitForFunction(() =>
      document.querySelector('#working')?.textContent.includes('revoked'),
    )
    await client.close()
    console.log('Passed private wardrobe isolation and client opening and revocation')
  }
  for (const width of [320, 390, 768, 1024]) {
    await p.setViewportSize({ width, height: 844 })
    await tab('avatar')
    assert.ok(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('.inspector').scrollWidth <=
            document.querySelector('.inspector').clientWidth + 1,
      ),
    )
  }
  assert.deepEqual(errors, [])
  console.log('Passed mobile sizing and asset checks')
} finally {
  await browser.close()
  await server?.close()
}
