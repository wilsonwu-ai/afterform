import { chromium } from 'playwright'
import { preview } from 'vite'
import { zipSync, strToU8 } from 'fflate'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const server = process.env.STUDIO_URL
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 5312 } })
const url = process.env.STUDIO_URL || server.resolvedUrls.local[0]
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await b.newPage({ viewport: { width: 1400, height: 880 } })
  p.setDefaultTimeout(19000)
  const errors = []
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url().split('?')[0])
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 220))
    if (m.text().includes('Shader Error')) errors.push(m.text().slice(0, 240))
  })
  const shot = async (name) => {
    if (!process.env.SHOTS) return
    await p.waitForTimeout(420)
    await p.screenshot({ path: process.env.SHOTS + '/now-' + name + '.jpg', quality: 92 })
  }
  // Supply only a synthetic feed from an existing example image, without device permission.
  await p.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const img = new Image()
      img.src = new URL('atlas.webp', location.href).href
      await img.decode()
      const c = document.createElement('canvas')
      c.width = c.height = 480
      const ctx = c.getContext('2d')
      const draw = () =>
        ctx.drawImage(img, 0, img.height / 3, img.width / 4, img.height / 3, 0, 0, 480, 480)
      draw()
      window.testFeed = c.captureStream(5)
      const t = setInterval(() => (window.testFeed.active ? draw() : clearInterval(t)), 100)
      return window.testFeed
    }
  })
  const click = (sel) => p.click(sel)
  const download = async (sel) => (await Promise.all([p.waitForEvent('download'), click(sel)]))[0]
  await p.goto(url + '#stylist?panel=pattern&block=6')
  await p.waitForSelector('[data-dim=chest]')
  await p.waitForSelector('#working[hidden]', { state: 'attached' })
  const spec = await download('#sample-pack')
  await p.setInputFiles('#pack-file', {
    name: 'test.csv',
    mimeType: 'text/csv',
    buffer: readFileSync(await spec.path()),
  })
  await p.selectOption('#pack-col', { label: 'M' })
  assert.equal(await p.inputValue('[data-proposal=chest]'), '104')
  await click('#review form button')
  assert.equal(await p.inputValue('[data-dim=waist]'), '90')
  assert.equal(
    await p.getAttribute('[data-type=shape] button:nth-child(3)', 'aria-pressed'),
    'true',
  )
  await p.fill('#instructions input', 'hem +10 cm')
  await click('#instructions button')
  assert.equal(await p.inputValue('[data-dim=hem]'), '118')
  await click('#undo-piece')
  assert.equal(await p.inputValue('[data-dim=hem]'), '108')
  await click('#redo-piece')
  const grip = await p.locator('#paper [data-grip=hem]').boundingBox()
  const x = grip.x + grip.width / 2,
    y = grip.y + grip.height / 2
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x + 10, y, { steps: 3 })
  await p.mouse.up()
  await p.waitForFunction(() => Number(document.querySelector('[data-dim=hem]').value) > 118)
  await click('#undo-piece')
  assert.equal(await p.inputValue('[data-dim=hem]'), '118')
  await click('#paper [data-piece=sleeve] path')
  assert.equal(await p.getAttribute('#map-pieces', 'aria-pressed'), 'true')
  await shot('mapped')
  await click('#strain')
  await p.waitForSelector('#stretch-key')
  await click('#strain')
  await click('#compare-look')
  await click('[data-type=shape] button:nth-child(2)')
  await p.waitForSelector('.compare-labels')
  await click('#compare-look')
  assert.match(readFileSync(await (await download('#get-spec')).path(), 'utf-8'), /Hem sweep,118/)
  assert.match(readFileSync(await (await download('#get-svg')).path(), 'utf-8'), /No allowances/)
  console.log('Passed size review, changes, piece mapping, stretch, compare and exports')
  const doc = await b.newPage()
  await doc.setContent(
    '<h1>Skirt</h1><p>Waist 79 cm</p><p>Skirt length 62 cm</p><p>Hem sweep 152 cm</p>',
  )
  const pdf = await doc.pdf()
  await doc.close()
  await p.setInputFiles('#pack-file', {
    name: 'skirt.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  })
  await p.waitForSelector('#review[open]')
  assert.equal(await p.inputValue('#import-block'), '4')
  assert.equal(
    await p.inputValue('[data-proposal=waist]'),
    '79',
    await p.textContent('#pack-summary'),
  )
  await click('#review form button')
  const ns = 'http://schemas.openxmlformats.org/'
  const sheet = ns + 'spreadsheetml/2006/main'
  const rel = ns + 'officeDocument/2006/relationships'
  const book = zipSync({
    'xl/workbook.xml': strToU8(
      '<workbook xmlns="' +
        sheet +
        '" xmlns:r="' +
        rel +
        '"><sheets><sheet name="Tech pack" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      '<Relationships xmlns="' +
        ns +
        'package/2006/relationships"><Relationship Id="rId1" Type="' +
        rel +
        '/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    ),
    'xl/worksheets/sheet1.xml': strToU8(
      '<worksheet xmlns="' +
        sheet +
        '"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Waist</t></is></c><c r="B1"><v>83</v></c></row></sheetData></worksheet>',
    ),
  })
  await p.setInputFiles('#pack-file', {
    name: 'skirt.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from(book),
  })
  await p.waitForSelector('#review[open]')
  assert.equal(await p.inputValue('[data-proposal=waist]'), '83')
  await click('#review form button')
  console.log('Passed PDF text and spreadsheet imports')
  await p.setInputFiles('#draft-image', 'public/cut-4.jpg')
  await p.waitForSelector('#trace[open]')
  await click('#trace form button')
  await click('#undo-piece')
  await click('[data-tab="avatar"]')
  await click('[data-mood=Smile]')
  await click('#camera-face')
  await p.waitForSelector('#freeze-face')
  await click('#freeze-face')
  assert.equal(await p.evaluate(() => window.testFeed.active), false)
  await click('[data-mood=Rest]')
  await click('[data-angle="0"]')
  await click('[data-tab=pose]')
  await click('[data-study="1"]')
  await shot('lines')
  await click('[data-study="2"]')
  await shot('notan')
  await click('[data-study="0"]')
  await click('[data-tab=pattern]')
  await click('[data-block="2"]')
  await click('[data-type=neck] button:nth-child(3)')
  await click('[data-type=shape] button:nth-child(2)')
  await shot('dress')
  console.log('Passed photo trace, expressions, simulated camera and drawing controls')
  await click('#present-look')
  await p.waitForSelector('#show-sheet')
  await shot('present')
  await click('button[data-display="2"]')
  await click('#scene-change')
  await click('#scene-change')
  await click('[data-shot="1"]')
  await shot('dark')
  await click('[data-choice="2"]')
  await click('[data-choice="0"]')
  await click('[data-shot="6"]')
  await p.waitForSelector('.runway[data-render="gaussians"][data-splats]')
  await p.waitForFunction(() => Number(document.querySelector('.runway').dataset.splats) > 60000)
  for (const who of [1, 2, 4, 3]) {
    await click('[data-choice="' + who + '"]')
    await p.waitForSelector('[data-choice="' + who + '"][aria-pressed="true"]')
    assert.equal(await p.getAttribute('[data-shot="6"]', 'aria-pressed'), 'true')
    assert.equal(await p.getAttribute('.runway', 'data-render'), 'gaussians')
  }
  await click('[data-shot="5"]')
  assert.equal(await p.getAttribute('[data-shot="6"]', 'aria-pressed'), 'true')
  await click('[data-shot="5"]')
  assert.equal(await p.getAttribute('[data-shot="5"]', 'aria-pressed'), 'false')
  await shot('portrait')
  await click('[data-rack="1"]')
  await click('[data-choice="3"]')
  await click('button[data-display="1"]')
  await p.waitForFunction(() =>
    document.querySelector('.show-label span').textContent.includes('Rowan'),
  )
  if (process.env.CLOUD_CHECK === '1') {
    await click('#send-show')
    await click('#confirm-save')
    await p.waitForSelector('#link-box input')
    const link = await p.inputValue('#link-box input')
    assert.ok(link.includes('present=1'))
    assert.ok(link.includes('shot=6'))
    const client = await b.newPage()
    try {
      await client.goto(link)
      await client.waitForSelector('#show-sheet')
      assert.match(await client.textContent('.show-label span'), /Rowan/)
      await client.waitForSelector('.runway[data-render="gaussians"]')
      assert.equal(await client.getAttribute('[data-shot="6"]', 'aria-pressed'), 'true')
      assert.equal(await client.getAttribute('button[data-display="1"]', 'aria-pressed'), 'true')
      assert.equal(await client.textContent('.show-label h2'), 'Custom dress')
      assert.equal(await client.textContent('#show-values'), await p.textContent('#show-values'))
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
    await click('#present-look')
    console.log('Passed client presentation link, garment round trip and revocation')
  }
  for (const width of [320, 390, 768, 1080, 1200]) {
    await p.setViewportSize({ width, height: 844 })
    await click('button[data-display="1"]')
    const angles = await p.locator('.show-angles').boundingBox()
    assert.ok(
      angles.x >= 0 && angles.x + angles.width <= width + 1,
      'Camera buttons fit at ' + width,
    )
    if (width === 390) await shot('mobile-show')
    await click('#exit-show')
    await p.waitForSelector('#board')
    assert.equal(await p.getAttribute('.runway', 'data-render'), 'studio')
    assert.ok(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('.inspector').scrollWidth <=
            document.querySelector('.inspector').clientWidth + 1,
      ),
      width + ' overflow',
    )
    await click('#present-look')
  }
  assert.deepEqual(errors, [])
  console.log('Passed look and model selections, presentation and responsive widths')
} finally {
  await b.close()
  await server?.close()
}
