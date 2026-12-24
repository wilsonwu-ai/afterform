import { build } from 'vite'
import { resolve } from 'node:path'
import { readdirSync, existsSync } from 'node:fs'

const root = resolve('.tools/nedo')
const examples = readdirSync(root + '/examples')
  .map((n) => resolve(root, 'examples', n, 'index.html'))
  .filter((f) => existsSync(f))
// Extend the local Contour build while retaining the unmodified checkout.
const checkpoint = {
  name: 'afterform-contour-checkpoint',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('/examples/contour/main.ts')) return
    const start = 'createWorld({'
    if (!code.includes(start)) throw Error('Contour world setup changed')
    return (
      `import { WEIGHTS_2026_12_08_FP32_URL as newer } from '../../src/weights/index.ts'
      const useNewer=new URLSearchParams(location.search).get('weights')==='dec08'
      const toggle=document.createElement('button')
      toggle.className='act'
      toggle.textContent=useNewer?'Dec 8 weights · use Dec 5':'Dec 5 weights · try Dec 8'
      toggle.onclick=()=>{location.search=useNewer?'':'?weights=dec08'}
      document.getElementById('mode-deform').closest('.ctl').before(toggle)
      ` + code.replace(start, start + 'weights:useNewer?newer:undefined,')
    )
  },
}
await build({
  configFile: false,
  base: './',
  root,
  plugins: [
    checkpoint,
    {
      name: 'relative-gallery-links',
      transformIndexHtml(html) {
        return html
          .replaceAll('href="/examples/', 'href="./examples/')
          .replace('href="/"', 'href="../../"')
      },
    },
  ],
  build: { outDir: 'gallery', rollupOptions: { input: [root + '/index.html', ...examples] } },
})
