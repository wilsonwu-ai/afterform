import { mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { port: 5199, host: '127.0.0.1' } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const fps = Number(process.env.FPS || 30),
  width = Number(process.env.WIDTH || 1280)
try {
  const p = await browser.newPage({ viewport: { width, height: Math.round((width * 9) / 16) } })
  p.on('pageerror', console.error)
  await p.goto(server.resolvedUrls.local[0] + '?t=0&clean')
  await p.waitForFunction(() => window.frameAt)
  await mkdir('renders', { recursive: true })
  const ff = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-vcodec',
      'mjpeg',
      '-i',
      '-',
      '-an',
      '-c:v',
      'libx264',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      'renders/afterform.mp4',
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  )
  const closed = once(ff, 'close')
  for (let i = 0; i < Math.round(fps * 9.6); i++) {
    const data = await p.evaluate((t) => {
      window.frameAt(t)
      return document.querySelector('#stage canvas').toDataURL('image/jpeg', 0.975).split(',')[1]
    }, i / fps)
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await once(ff.stdin, 'drain')
    if (i % fps === 0) console.log('Rendered', i / fps, 'seconds')
  }
  ff.stdin.end()
  if ((await closed)[0] !== 0) throw Error('FFmpeg failed')
} finally {
  await browser.close()
  await server.close()
}
