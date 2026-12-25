// CLOUD_CHECK=1 opens a temporary synthetic client copy, then revokes it.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = process.env.STUDIO_URL
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 5301 } })
const url = process.env.STUDIO_URL || server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await browser.newPage({ viewport: { width: 1290, height: 854 } })
  const errors = []
  p.setDefaultTimeout(30000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.status() >= 400 && r.url().startsWith(url)) errors.push(r.url().split('?')[0])
  })
  await p.goto(url + '#stylist?panel=avatar&study=portrait')
  await p.waitForSelector('.portrait-mode[data-render=studio]')
  const click = (q) => p.click(q)
  const input = (k) => p.locator('[data-expression=' + k + ']')
  const rendered = () =>
    p.evaluate(async () => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      )
      const source = document.querySelector('.runway canvas')
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 160
      canvas.getContext('2d').drawImage(source, 0, 0, 160, 160)
      return canvas.toDataURL()
    })
  const file = async (id) => {
    const [download] = await Promise.all([p.waitForEvent('download'), click(id)])
    return readFile(await download.path())
  }
  assert.equal(await p.locator('[data-mood]').count(), 12)
  assert.equal(await input('smile').inputValue(), '72')
  const frames = new Set()
  for (const preset of await p.locator('[data-mood]').all()) {
    await preset.click()
    frames.add(await rendered())
  }
  assert.equal(frames.size, 12)
  await click('#face-reset')
  await click('[data-side=Left]')
  await input('smile').fill('65')
  await click('[data-side=Right]')
  assert.equal(await input('smile').inputValue(), '0')
  await click('[data-side=Left]')
  await click('#face-undo')
  assert.equal(await input('smile').inputValue(), '0')
  await click('#face-redo')
  assert.equal(await input('smile').inputValue(), '65')
  await click('#portrait-handles')
  const handle = p.locator('[data-muscle=smile]')
  await handle.waitFor()
  const box = await handle.boundingBox()
  await p.mouse.move(box.x + 9, box.y + 9)
  await p.mouse.down()
  await p.mouse.move(box.x + 9, box.y + 33, { steps: 5 })
  await p.mouse.up()
  assert.ok(+(await input('smile').inputValue()) < 40)
  await click('#portrait-handles')
  await click('[data-side=Both]')
  await click('[data-mood=Grin]')
  const grin = await rendered()
  await click('#portrait-wire')
  assert.notEqual(await rendered(), grin)
  await click('#portrait-wire')
  await click('[data-channel=Gaze]')
  await input('gazeX').fill('76')
  assert.notEqual(await rendered(), grin)
  await click('[data-channel=Head]')
  await input('yaw').fill('18')
  await input('pitch').fill('6')
  const { controls } = JSON.parse(await file('#expression-file'))
  assert.equal(controls.smileRight, 100)
  assert.equal(controls.yaw, 18)
  assert.equal(controls.gazeX, 76)
  const glb = await file('#head-file')
  assert.equal(glb.toString('ascii', 0, 4), 'glTF')
  const scene = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
  assert.ok(scene.meshes.length >= 2 && scene.images.length)
  console.log(
    'Passed 12 distinct renders, unilateral controls, undo/redo, handles, mesh, gaze, turn and head exports',
  )
  if (process.env.CLOUD_CHECK === '1') {
    await click('#share-look')
    await click('#confirm-save')
    await p.waitForSelector('#link-box input')
    const link = await p.inputValue('#link-box input')
    const client = await browser.newPage()
    try {
      assert.ok(link.includes('shot=6') && link.includes('present=1'))
      await client.goto(link)
      await client.waitForSelector('.runway[data-render=gaussians][data-splats]')
      await client.waitForSelector('[data-shot="6"][aria-pressed=true]')
      assert.equal(await client.inputValue('[data-expression=gazeX]'), '76')
      assert.equal(await client.inputValue('[data-expression=yaw]'), '18')
      assert.equal(await client.inputValue('[data-expression=mouth]'), '43')
    } finally {
      await client.close()
      await click('#cancel-save')
      await click('[data-tab=saved]')
      await click('#library button:text-is("Revoke")')
      await click('#library button:text-is("Confirm revoke")')
      await p.waitForFunction(() =>
        document.querySelector('#library').textContent.includes('will appear here'),
      )
      await click('[data-tab=avatar]')
      await click('#face-zoom')
    }
    console.log('Verified and revoked the temporary client portrait')
  }
  await click('#present-look')
  await p.waitForSelector('.runway[data-render=gaussians][data-splats]')
  await p.waitForSelector('[data-shot="6"][aria-pressed=true]')
  await click('[data-choice="1"]')
  await p.waitForSelector('[data-choice="1"][aria-pressed=true]')
  assert.equal(await input('yaw').inputValue(), '18')
  await click('#exit-show')
  await click('[data-tab=saved]')
  const backup = await file('#backup')
  assert.deepEqual(JSON.parse(backup).look.smile, 100)
  await click('#reset-look')
  await p.setInputFiles('#look-file', {
    name: 'example.json',
    mimeType: 'application/json',
    buffer: backup,
  })
  await p.waitForFunction(() =>
    document.querySelector('#working').textContent.startsWith('Preview ready'),
  )
  await click('#close-up')
  assert.equal(await input('yaw').inputValue(), '18')
  for (const width of [320, 390, 768, 1290]) {
    await p.setViewportSize({ width, height: 820 })
    await rendered()
    const sizes = await p.evaluate(() =>
      ['.camera-row', '.rail-content', '.expression-history'].map((selector) => {
        const el = document.querySelector(selector),
          r = el.getBoundingClientRect()
        return [r.left, r.right, el.scrollWidth - el.clientWidth]
      }),
    )
    for (const [left, right, overflow] of sizes)
      assert.ok(left >= -1 && right <= width + 1 && overflow < 2, JSON.stringify({ width, sizes }))
  }
  await click('[data-angle="0"]')
  await p.waitForSelector('.portrait-mode', { state: 'detached' })
  assert.equal(await input('yaw').inputValue(), '18')
  assert.deepEqual(errors, [])
  console.log(
    'Passed model change, presentation, look round trip, outfit view and 320 to 1290 pixel widths',
  )
} finally {
  await browser.close()
  await server?.close()
}
