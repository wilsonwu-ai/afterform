import { chromium } from 'playwright'
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'

const server = await createServer({ server: { host: '127.0.0.1', port: 5287 } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto(server.resolvedUrls.local[0] + '#hands')
  const faces = await page.evaluate(async () => {
    const { scanPortrait } = await import('/src/portrait.js')
    const atlas = new Image()
    atlas.src = './atlas.webp'
    await atlas.decode()
    const size = atlas.naturalWidth / 4
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const faces = []
    for (let i = 0; i < 4; i++) {
      canvas.getContext('2d').drawImage(atlas, -i * size, -size)
      faces.push(await scanPortrait(canvas))
    }
    return faces
  })
  console.log(faces.map(({ points: p }) => [p[10], p[152], p[234], p[454], p[1]]))
  writeFileSync('public/faces.json', JSON.stringify(faces))
} finally {
  await browser.close()
  await server.close()
}
