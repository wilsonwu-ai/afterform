import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { preview } from 'vite'

const apps = [
  ['Afterform', 'dist', 5183],
  ['Handcraft', '.tools/handcraft/dist', 5191],
  ['Mesh2Hair', '.tools/mesh-2-hair/dist', 5192],
  ['NeDO', '.tools/nedo/gallery', 5193],
]
const running = []
for (const [name, dir, port] of apps) {
  if (!existsSync(dir + '/index.html')) continue
  const root = resolve(dir)
  const server = await preview({
    configFile: false,
    build: { outDir: root },
    preview: { port, host: '127.0.0.1', strictPort: true },
  })
  running.push(server)
  console.log(name, server.resolvedUrls.local[0])
}
let editor
if (existsSync('.tools/humanoit/.env.local')) {
  const built = existsSync('.tools/humanoit/output/web/editor.html')
  editor = spawn(
    process.execPath,
    ['scripts/start-editor.mjs', ...(built ? ['--preview'] : []), '--port', '5872'],
    { cwd: '.tools/humanoit', stdio: 'inherit' },
  )
} else console.log('Humanoit assets require npm run character')
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, async () => {
    editor?.kill()
    await Promise.all(running.map((s) => s.close()))
  })
