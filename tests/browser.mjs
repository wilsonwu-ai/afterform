import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const server = process.env.STUDIO_URL
  ? null
  : await preview({ preview: { port: 5198, host: '127.0.0.1' } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({
    viewport: { width: 1200, height: 780 },
    acceptDownloads: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (/GL_INVALID|Shader Error/.test(m.text())) errors.push(m.text())
  })
  const go = (tab) => page.locator('nav a[href="#' + tab + '"]').click()
  page.setDefaultTimeout(30000)
  const url = process.env.STUDIO_URL || server.resolvedUrls.local[0]
  if (process.env.STUDIO_URL)
    page.on('request', (r) => {
      if (/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(r.url()) && !r.url().startsWith(url))
        errors.push(r.url())
    })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  await page.goto(url + '?t=1')
  await page.waitForFunction(() => window.frameAt)
  await page.click('#edit-hand')
  await page.click('#fist')
  assert.equal(await page.locator('#digits input').first().inputValue(), '100')
  await page.click('#mirror')
  await page.click('#play')
  await page.click('[data-layer="3"]')
  const [png] = await Promise.all([page.waitForEvent('download'), page.click('.save')])
  assert.match(png.suggestedFilename(), /png$/)
  await page.click('#tools')
  assert.equal(await page.locator('#tool-list > a span b').count(), 7)
  assert.equal(await page.locator('.sources div').count(), 23)
  if (process.env.STUDIO_URL) assert.equal(await page.locator('a[href*="127.0.0.1"]').count(), 0)
  await page.keyboard.press('Escape')
  await go('drape')
  await page.selectOption('#stance', '175')
  const pin = page.locator('.pin').first()
  const pos = await pin.boundingBox()
  await page.mouse.move(pos.x + 15, pos.y + 15)
  await page.mouse.down()
  await page.mouse.move(pos.x + 88, pos.y + 30, { steps: 5 })
  await page.mouse.up()
  assert.ok(Math.abs(pos.x - (await pin.boundingBox()).x) > 20)
  await page.click('#drawing')
  await page.locator('details.skirt-only summary').click()
  const [pattern] = await Promise.all([page.waitForEvent('download'), page.click('#cut')])
  assert.equal(pattern.suggestedFilename(), 'skirt.dxf')
  await page.click('.clothes button:text-is("Coat")')
  await page.selectOption('#fit', { label: 'Loose' })
  await page.selectOption('#sleeves', 'Short')
  await page.click('#notan')
  await page.click('#lighting summary')
  await page.selectOption('#preset', 'Side')
  assert.equal(await page.inputValue('#azimuth'), '85')
  assert.equal(await page.getAttribute('#drawing', 'aria-pressed'), 'false')
  await go('poses')
  await page.fill('#search', 'wave neutral')
  await page.locator('#grid button').first().waitFor()
  assert.equal(await page.locator('#grid button').count(), 1)
  await page.click('#ink')
  await page.click('#grid button')
  assert.equal(await page.locator('#strip img').count(), 5)
  const [sheet] = await Promise.all([page.waitForEvent('download'), page.click('#sheet')])
  assert.ok(await sheet.path())
  await page.click('#send')
  await page.locator('#drape').waitFor()
  await go('poses')
  await page.click('#depth')
  await page.selectOption('#angle', 'High angle')
  await page.click('#grid button')
  await page.click('#compose')
  await page.waitForSelector('#recipe img')
  assert.match(page.url(), /pose=2&view=3/)
  await page.click('#recipe button.sample[data-choose="2"]')
  await page.fill('#picker input', 'olive')
  await page.click('#swatches button')
  await page.selectOption('#language', '中文')
  assert.match(await page.textContent('#prompt'), /橄榄绿/)
  const hash = new URL(page.url()).hash
  await page.click('#shuffle')
  await page.goto(url + '?t=1' + hash)
  await page.waitForFunction(() => document.querySelector('#prompt').textContent.includes('橄榄绿'))
  const [board] = await Promise.all([page.waitForEvent('download'), page.click('#board')])
  assert.match(board.suggestedFilename(), /atlas-0-0-2-2-3.png/)
  await go('splats')
  await page.waitForFunction(() => document.querySelector('#filename')?.textContent === 'Balance')
  await page.click('#mina')
  await page.waitForSelector('#before img')
  assert.match(await page.textContent('#after'), /splats/)
  await page.click('#compare')
  assert.ok(await page.isHidden('#before'))
  await page.waitForFunction(() => document.querySelector('#filename').textContent.includes('Mina'))
  await page.setInputFiles(
    '#model',
    await sheet.path().then(async (path) => ({
      name: 'sheet.png',
      mimeType: 'image/png',
      buffer: await (await import('node:fs/promises')).readFile(path),
    })),
  )
  await page.waitForFunction(() =>
    document.querySelector('#filename').textContent.includes('sheet.png'),
  )
  await page.locator('#export-splat').waitFor()
  const [splat] = await Promise.all([page.waitForEvent('download'), page.click('#export-splat')])
  assert.match(splat.suggestedFilename(), /splat$/)
  await page.setViewportSize({ width: 390, height: 844 })
  for (const tab of ['splats', 'hands', 'poses', 'drape', 'atlas']) {
    await go(tab)
    await page.locator('#' + tab).waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  }
  assert.deepEqual(errors, [])
  console.log(
    'Passed hand posing, exports, drape handles, DXF, gallery, Atlas, photo splats, and mobile checks.',
  )
} finally {
  await browser?.close()
  await server?.close()
}
